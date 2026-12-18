import type { Metadata } from "next";
import { SignupForm } from "@/components/auth/signup-form";
import { buildPublicMetadata } from "@/lib/seo";

export const metadata: Metadata = buildPublicMetadata({
  title: "Create Account",
  description: "Create a SitePilot AI account to start running automated browser audits and quality checks.",
  path: "/signup",
});

export default function SignupPage() {
  return <SignupForm />;
}
