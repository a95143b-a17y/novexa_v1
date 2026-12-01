import type { Metadata } from "next";
import LandingExperience from "@/components/landing-experience";

export const metadata: Metadata = {
  title: "NOVEXA — Apprendre sans limites",
  description: "NOVEXA, votre espace d’apprentissage personnalisable."
};

export default function HomePage() {
  return <LandingExperience />;
}
