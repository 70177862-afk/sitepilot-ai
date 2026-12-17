import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { MotionProvider } from "@/components/layout/motion-provider";
import { ThemeProvider } from "@/components/layout/theme-provider";
import "./globals.css";

const geistSans = Geist({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
  weight: ["400", "500", "600", "700"],
});

const geistMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
  weight: ["400", "500", "600"],
});

const SITE_URL = "https://sitepilot-ai-beta.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "SitePilot AI — Autonomous Website Testing & Quality Platform",
    template: "%s — SitePilot AI",
  },
  description:
    "Autonomous Playwright browser testing with Gemini AI planning, measured Web Vitals, multi-viewport responsiveness checks, and evidence-backed bug reports.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: "SitePilot AI",
    title: "SitePilot AI — Autonomous Website Testing & Quality Platform",
    description:
      "Execute real Playwright browser audits across Desktop, Tablet, and Mobile viewports, measure Web Vitals, and export developer-ready bug reports.",
  },
  twitter: {
    card: "summary_large_image",
    title: "SitePilot AI — Autonomous Website Testing & Quality Platform",
    description:
      "Real Playwright browser audits with measured Web Vitals, responsive verification, and evidence-backed reports.",
  },
};

const THEME_INIT_SCRIPT = `
(function() {
  try {
    var t = localStorage.getItem('sitepilot-theme');
    var dark = t === 'dark' || ((!t || t === 'system') && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', dark);
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen antialiased">
        <ThemeProvider>
          <MotionProvider>{children}</MotionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
