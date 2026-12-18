import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { buildPublicMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPublicMetadata({
  title: "Forgot Password",
  description: "Request a password reset link for your SitePilot AI workspace account.",
  path: "/forgot-password",
});

export default function ForgotPasswordPage() {
  const emailConfigured = Boolean(process.env.RESEND_API_KEY?.trim());
  return <ForgotPasswordForm emailConfigured={emailConfigured} />;
}
