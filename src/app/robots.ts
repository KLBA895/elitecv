import type { MetadataRoute } from "next";
import { isPreviewDeployment } from "../lib/deployment";

export default function robots(): MetadataRoute.Robots {
  if (isPreviewDeployment()) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin/",
        "/api/",
        "/stripe-test",
        "/zahlung-erfolgreich",
        "/zahlung-abgebrochen",
      ],
    },

    sitemap: "https://www.elitecv.ch/sitemap.xml",
  };
}