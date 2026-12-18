import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/login-form";
import { buildPublicMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPublicMetadata({
  title: "Sign In",
  description: "Sign in to your SitePilot AI workspace to run website audits and inspect reports.",
  path: "/login",
});

export default function LoginPage() {
  return <LoginForm />;
}
