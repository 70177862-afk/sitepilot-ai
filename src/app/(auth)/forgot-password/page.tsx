import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Forgot Password",
  description: "Request a password reset link for your SitePilot AI workspace account.",
};

export default function ForgotPasswordPage() {
  const emailConfigured = Boolean(process.env.RESEND_API_KEY?.trim());
  return <ForgotPasswordForm emailConfigured={emailConfigured} />;
}
