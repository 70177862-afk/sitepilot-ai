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
  const hasResendKey = Boolean(process.env.RESEND_API_KEY?.trim());
  const hasVerifiedSender = Boolean(process.env.EMAIL_FROM?.trim());
  const emailConfigured = hasResendKey && hasVerifiedSender;
  return (
    <ForgotPasswordForm
      emailConfigured={emailConfigured}
      hasResendKey={hasResendKey}
      hasVerifiedSender={hasVerifiedSender}
    />
  );
}
