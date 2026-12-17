import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/platform",
          "/workflow",
          "/monitoring",
          "/reporting",
          "/sample-report",
          "/about",
          "/contact",
          "/privacy",
          "/terms",
          "/login",
          "/signup",
        ],
        disallow: [
          "/dashboard",
          "/audits",
          "/audits/",
          "/runs",
          "/runs/",
          "/analytics",
          "/issues",
          "/performance",
          "/responsive",
          "/accessibility",
          "/seo",
          "/reports",
          "/evidence",
          "/settings",
          "/profile",
          "/security",
          "/api/",
        ],
      },
    ],
    sitemap: "https://sitepilot-ai-beta.vercel.app/sitemap.xml",
  };
}
