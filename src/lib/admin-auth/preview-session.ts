// Local-development simulation only. Never use as production authentication.
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const PREVIEW_COOKIE = "elitecv_admin_preview_session";
export const SESSION_SECONDS = 60 * 60;
export const PREVIEW_HOME = "/admin/preview";
const ORDER_ID = /^TEST-(CH|DE|AT)-(?:[0-9]{4}|[a-f0-9]{12})$/;
const allowedPages = new Set([PREVIEW_HOME, "/admin/dach-preview", "/admin/interview-preview", "/admin/talent-preview"]);
type PreviewConfig = { passwordHash: string; signingKey: string };

export function getPreviewConfig(env: { [key: string]: string | undefined } = process.env): PreviewConfig | null {
  if (env.NODE_ENV !== "development") return null;
  const passwordHash = env.ELITECV_ADMIN_PREVIEW_PASSWORD_SHA256;
  const signingKey = env.ELITECV_ADMIN_PREVIEW_SESSION_KEY;
  if (!passwordHash || !signingKey || !/^[a-f0-9]{64}$/.test(passwordHash) || !/^[a-f0-9]{64}$/.test(signingKey) ||
      passwordHash === signingKey || /^0+$/.test(signingKey)) return null;
  return { passwordHash, signingKey };
}
export function getLocalPreviewOrigin(host: string | null): string | null {
  if (!host || !/^(localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/i.test(host)) return null;
  try {
    const origin = new URL("http://" + host);
    return origin.origin;
  } catch { return null; }
}
export function localFormOrigin(headers: Pick<Headers, "get">): string | null {
  const origin = getLocalPreviewOrigin(headers.get("host"));
  return origin && headers.get("origin") === origin ? origin : null;
}
export function safePreviewDestination(raw: unknown): string {
  if (typeof raw !== "string" || raw.length > 300 || !raw.startsWith("/admin/")) return PREVIEW_HOME;
  try {
    const url = new URL(raw, "http://localhost");
    if (url.origin !== "http://localhost" || !allowedPages.has(url.pathname) || url.hash) return PREVIEW_HOME;
    const order = url.searchParams.getAll("order");
    const acceptsOrder = url.pathname === "/admin/dach-preview" || url.pathname === "/admin/interview-preview";
    if (acceptsOrder && order.length === 1 && ORDER_ID.test(order[0])) return url.pathname + "?order=" + encodeURIComponent(order[0]);
    return url.pathname;
  } catch { return PREVIEW_HOME; }
}
export function previewDestination(path: string, order?: unknown): string {
  return safePreviewDestination(path + (typeof order === "string" && ORDER_ID.test(order) ? "?order=" + encodeURIComponent(order) : ""));
}
export function previewLoginUrl(next: unknown, error?: "invalid" | "limited" | "setup") {
  const query = new URLSearchParams({ next: safePreviewDestination(next) });
  if (error) query.set("error", error);
  return "/admin/preview-login?" + query.toString();
}
export function passwordMatches(password: unknown, config: PreviewConfig): boolean {
  if (typeof password !== "string" || !/^[A-Za-z0-9_-]{32}$/.test(password)) return false;
  return timingSafeEqual(createHash("sha256").update(password).digest(), Buffer.from(config.passwordHash, "hex"));
}
function signature(payload: string, config: PreviewConfig): Buffer {
  // Password rotation invalidates existing cookies as well.
  return createHmac("sha256", Buffer.from(config.signingKey, "hex"))
    .update("elitecv-local-preview-v1:" + config.passwordHash + ":" + payload).digest();
}
export function issuePreviewSession(config: PreviewConfig, now = Date.now()): string {
  const issued = Math.floor(now / 1000);
  const payload = issued + "." + randomBytes(24).toString("base64url");
  return payload + "." + signature(payload, config).toString("base64url");
}
export function validPreviewSession(token: unknown, config: PreviewConfig | null, now = Date.now()): boolean {
  if (!config || typeof token !== "string" || !/^\d{1,12}\.[A-Za-z0-9_-]{32}\.[A-Za-z0-9_-]{43}$/.test(token)) return false;
  const [issued, nonce, mac] = token.split(".");
  const seconds = Number(issued);
  const current = Math.floor(now / 1000);
  if (!Number.isSafeInteger(seconds) || seconds > current || current - seconds >= SESSION_SECONDS) return false;
  const received = Buffer.from(mac, "base64url");
  if (received.length !== 32 || received.toString("base64url") !== mac) return false;
  return timingSafeEqual(received, signature(issued + "." + nonce, config));
}
export function createPreviewLoginLimiter(max = 5, windowMs = 60_000) {
  let attempts: number[] = [];
  return (now = Date.now()): boolean => {
    attempts = attempts.filter((at) => now >= at && now - at < windowMs);
    if (attempts.length >= max) return false;
    attempts.push(now);
    return true;
  };
}
export async function readPreviewLoginForm(request: Request): Promise<{ password: string; next: string } | null> {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/x-www-form-urlencoded" || !request.body) return null;
  const reader = request.body.getReader();
  let bytes = 0;
  const chunks: Uint8Array[] = [];
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 2048) { await reader.cancel(); return null; }
      chunks.push(value);
    }
    const form = new URLSearchParams(Buffer.concat(chunks).toString("utf8"));
    if (form.getAll("password").length !== 1 || form.getAll("next").length !== 1 || [...form.keys()].some((key) => !["password", "next"].includes(key))) return null;
    return { password: form.get("password")!, next: safePreviewDestination(form.get("next")) };
  } catch { return null; }
  finally { reader.releaseLock(); }
}
