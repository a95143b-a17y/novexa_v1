import { NextResponse } from "next/server";
import { getAuth, isAuthConfigured } from "@/lib/auth";
import { getNvidiaPublicStatus } from "@/lib/nvidia/config";

export const dynamic = "force-dynamic";

function jsonError(status: number, error: string) {
  return NextResponse.json(
    { error },
    {
      status,
      headers: {
        "Cache-Control": "no-store, max-age=0",
        Vary: "Cookie"
      }
    }
  );
}

/**
 * Internal provider diagnostics. Restricted to platform administrators.
 * Never returns API keys, model secrets, base URLs or provider response data.
 */
export async function GET(request: Request) {
  if (!isAuthConfigured()) {
    return jsonError(503, "AUTH_NOT_CONFIGURED");
  }

  let session;
  try {
    session = await getAuth().api.getSession({ headers: request.headers });
  } catch {
    return jsonError(503, "AUTH_UNAVAILABLE");
  }

  if (!session) {
    return jsonError(401, "AUTH_REQUIRED");
  }

  if (session.user.role !== "platform_admin") {
    return jsonError(403, "ACCESS_DENIED");
  }

  return NextResponse.json(
    { provider: getNvidiaPublicStatus() },
    {
      status: 200,
      headers: {
        "Cache-Control": "no-store, max-age=0",
        Vary: "Cookie"
      }
    }
  );
}
