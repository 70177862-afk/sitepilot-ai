import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { prisma } from "@/db/prisma";
import { getTrustedOrigins } from "@/lib/auth-origins";

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  trustedOrigins: (request) => getTrustedOrigins(process.env, request),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    autoSignIn: true,
    async sendResetPassword({ user, url }) {
      const apiKey = process.env.RESEND_API_KEY?.trim();
      const from = process.env.EMAIL_FROM?.trim();
      if (!apiKey || !from) {
        console.warn("[auth:reset] Password reset requested, but RESEND_API_KEY or EMAIL_FROM is not configured.");
        throw new Error(
          "Password reset email delivery requires RESEND_API_KEY and a verified sending domain (EMAIL_FROM)."
        );
      }
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from,
          to: [user.email],
          subject: "Reset your SitePilot AI password",
          text: `Reset your SitePilot AI password using this link: ${url}`,
        }),
      });
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        console.error("[auth:reset] Resend delivery failed:", res.status, body.slice(0, 200));
        throw new Error("Unable to send password reset email right now.");
      }
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // refresh daily
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60, // 5 minutes
    },
  },
  plugins: [nextCookies()],
});

export type AuthSession = typeof auth.$Infer.Session;

export async function getServerSession() {
  return auth.api.getSession({
    headers: await headers(),
  });
}
