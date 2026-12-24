// Server-side check in every protected page. A layout alone is insufficient.
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { getLocalPreviewOrigin, getPreviewConfig, PREVIEW_COOKIE, previewLoginUrl, validPreviewSession } from "./preview-session";

export async function requireLocalPreviewHost() {
  if (process.env.NODE_ENV !== "development" || !getLocalPreviewOrigin((await headers()).get("host"))) notFound();
}
export async function hasPreviewAdminSession(): Promise<boolean> {
  const config = getPreviewConfig();
  const cookie = (await cookies()).get(PREVIEW_COOKIE)?.value;
  return validPreviewSession(cookie, config);
}
export async function requirePreviewAdmin(next: string) {
  await requireLocalPreviewHost();
  if (!(await hasPreviewAdminSession())) redirect(previewLoginUrl(next));
}
