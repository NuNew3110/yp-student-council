import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-config";

const publicRoutes = [
  "",
  "/activities",
  "/announcements",
  "/organization",
  "/calendar",
  "/past-activities",
  "/gallery",
  "/policies",
  "/achievements",
  "/project-tracking",
  "/online-voting",
  "/feedback",
  "/faq",
  "/contact",
];

export default function sitemap(): MetadataRoute.Sitemap {
  return publicRoutes.map((route) => ({
    url: `${SITE_URL}${route}`,
    changeFrequency: route === "" || route === "/activities" || route === "/announcements" ? "daily" : "weekly",
    priority: route === "" ? 1 : 0.7,
  }));
}
