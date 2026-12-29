// Only preview deployments or the local development server; no production domains.
export function euPreviewOrigin(headers: Headers): string | null {
  const host = headers.get("host")?.toLowerCase();
  if (!host) return null;
  if (process.env.NODE_ENV === "development" && /^(localhost|127\.0\.0\.1)(:[0-9]+)?$/.test(host)) return `http://${host}`;
  if (process.env.VERCEL_ENV !== "preview" || !/^[a-z0-9-]+\.vercel\.app$/.test(host)) return null;
  const hosts = [process.env.VERCEL_URL,process.env.VERCEL_BRANCH_URL].filter(Boolean).map(v=>v!.toLowerCase());
  return hosts.includes(host) ? `https://${host}` : null;
}
