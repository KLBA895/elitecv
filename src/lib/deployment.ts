/**
 * Local development and explicitly marked Vercel preview/development builds.
 * Preserve the existing production behavior on the live deployment.
 * This controls discovery and analytics only, not payment or data access.
 */
export function isPreviewDeployment(): boolean {
  return process.env.NODE_ENV !== "production"
    || process.env.VERCEL_ENV === "preview"
    || process.env.VERCEL_ENV === "development";
}
