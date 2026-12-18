"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { PageTransition } from "@/components/layout/page-transition";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";

export function ForgotPasswordForm({
  emailConfigured,
  hasResendKey = false,
  hasVerifiedSender = false,
}: {
  emailConfigured: boolean;
  hasResendKey?: boolean;
  hasVerifiedSender?: boolean;
}) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const missingParts = [
    !hasResendKey ? "email API key (RESEND_API_KEY)" : null,
    !hasVerifiedSender ? "verified sending domain (EMAIL_FROM)" : null,
  ].filter(Boolean);
  const missingRequirementMessage = `Password reset email delivery is unavailable in this deployment until ${missingParts.join(" and ")} ${missingParts.length === 1 ? "is" : "are"} configured.`;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSent(false);

    if (!email.trim()) {
      setError("Enter the email address associated with your account.");
      return;
    }

    if (!emailConfigured) {
      setError(
        `${missingRequirementMessage} Please contact the workspace administrator or create a new account.`
      );
      return;
    }

    setLoading(true);
    try {
      const result = await authClient.requestPasswordReset({
        email: email.trim(),
        redirectTo: "/reset-password",
      });

      if (result.error) {
        setError(result.error.message || "Unable to send password reset instructions.");
        return;
      }

      setSent(true);
    } catch {
      setError("Unable to send password reset instructions right now.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <PageTransition>
      <div className="space-y-1.5">
        <h1 className="text-xl font-bold tracking-tight text-[#101828] dark:text-slate-50">
          Reset your password
        </h1>
        <p className="text-xs text-[#526078] dark:text-[#98A2B3]">
          Enter your account email to receive a time-limited password reset link.
        </p>
      </div>

      {!emailConfigured && (
        <div
          role="status"
          className="mt-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{missingRequirementMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
        <Input
          label="Work email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@company.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/80 dark:bg-rose-950/50 dark:text-rose-300"
          >
            {error}
          </div>
        )}

        {sent && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-800 dark:border-emerald-900/70 dark:bg-emerald-950/40 dark:text-emerald-300"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              If an account exists for <strong className="font-semibold">{email.trim()}</strong>, a
              password reset link has been sent.
            </span>
          </div>
        )}

        <Button type="submit" loading={loading} className="w-full">
          Send reset link
        </Button>
      </form>

      <div className="mt-5 flex items-center justify-between text-xs text-[#526078] dark:text-[#98A2B3]">
        <Link
          href="/login"
          className="font-medium text-[#315BDB] underline-offset-4 hover:underline dark:text-[#6D8FF5]"
        >
          Back to Sign in
        </Link>
        <Link href="/contact" className="hover:underline">
          Support options
        </Link>
      </div>
    </PageTransition>
  );
}
