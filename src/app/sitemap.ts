import type { MetadataRoute } from "next";

const BASE_URL = "https://sitepilot-ai-beta.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = [
    "",
    "/platform",
    "/workflow",
    "/monitoring",
    "/reporting",
    "/sample-report",
    "/about",
    "/contact",
    "/privacy",
    "/terms",
  ];

  return routes.map((route) => ({
    url: `${BASE_URL}${route}`,
    changeFrequency: route === "" || route === "/sample-report" ? "weekly" : "monthly",
    priority: route === "" ? 1.0 : route === "/sample-report" || route === "/platform" ? 0.8 : 0.6,
  }));
}
