import type { ReactNode } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getSessionFromHeaders } from "@/lib/auth-guards";
import { getDatabasePool, isDatabaseConfigured } from "@/lib/database";

export const dynamic = "force-dynamic";

export default async function LearnerAreaLayout({ children }: { children: ReactNode }) {
  const session = await getSessionFromHeaders(await headers());
  if (!session) redirect("/connexion?next=%2Fapp");

  // Les comptes de pilotage NOVEXA ne passent pas par la souscription commerciale.
  if (session.user.role === "platform_admin") return children;

  if (!isDatabaseConfigured()) redirect("/abonnement?required=1&setup=1");

  try {
    const result = await getDatabasePool().query(
      `SELECT
         p.onboarding_completed_at,
         (
           SELECT s.status
           FROM subscriptions s
           WHERE s.provider = 'stripe' AND s.user_id = p.id
           ORDER BY s.created_at DESC
           LIMIT 1
         ) AS subscription_status
       FROM profiles p
       WHERE p.id = $1
       LIMIT 1`,
      [session.user.id]
    );

    if (result.rowCount !== 1 || !result.rows[0].onboarding_completed_at) {
      redirect("/personnalisation");
    }

    if (!["active", "trialing"].includes(String(result.rows[0].subscription_status || ""))) {
      redirect("/abonnement?required=1");
    }
  } catch (error) {
    if (error && typeof error === "object" && "digest" in error) throw error;
    redirect("/abonnement?required=1&setup=1");
  }

  return children;
}
