import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getPreviewConfig, safePreviewDestination } from "@/lib/admin-auth/preview-session";
import { hasPreviewAdminSession, requireLocalPreviewHost } from "@/lib/admin-auth/preview-access";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "EliteCV – Administration anmelden (lokal)",
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
  alternates: { canonical: null }, openGraph: null, twitter: null,
};

export default async function PreviewLoginPage({ searchParams }: {
  searchParams: Promise<{ next?: string | string[]; error?: string | string[] }>;
}) {
  await requireLocalPreviewHost();
  const params = await searchParams;
  const next = safePreviewDestination(params.next);
  const configured = !!getPreviewConfig();
  if (configured && await hasPreviewAdminSession()) redirect(next);
  const error = params.error === "invalid" ? "Testpasswort nicht gültig." :
    params.error === "limited" ? "Zu viele Versuche. Bitte eine Minute warten." : "";
  return (
    <main lang="de" className="flex min-h-screen items-center justify-center bg-[#F6F7F9] px-5 py-12 text-[#0A1F44]">
      <section className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-7 shadow-sm sm:p-9">
        <p className="text-2xl font-bold">Elite<span className="text-[#99772B]">CV</span></p>
        <h1 className="mt-6 text-2xl font-bold">Administration</h1>
        <p className="mt-2 text-sm text-slate-600">Anmelden zur lokalen DACH-Testumgebung</p>
        {!configured ? (
          <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm">
            <h2 className="font-semibold">Testlogin noch nicht eingerichtet</h2>
            <p className="mt-2">Im Projektterminal ausführen:</p>
            <code className="mt-2 block break-all rounded bg-white p-2 text-xs">node ./src/scripts/setup-admin-preview.mjs</code>
            <p className="mt-2">Danach den lokalen Entwicklungsserver neu starten. Passwort niemals weitergeben.</p>
          </div>
        ) : (
          <form method="post" action="/admin/preview-login/session" className="mt-6 space-y-4">
            <input type="hidden" name="next" value={next} />
            <label className="block text-sm font-semibold" htmlFor="preview-password">
              Lokales Testpasswort
              <input id="preview-password" name="password" type="password" autoComplete="current-password" spellCheck={false}
                required minLength={32} maxLength={32} className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-3 focus:outline-2 focus:outline-[#99772B]" />
            </label>
            {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            <button type="submit" className="w-full rounded-lg bg-[#0A1F44] px-4 py-3 text-sm font-semibold text-white hover:bg-[#19345D]">Anmelden</button>
          </form>
        )}
        <p className="mt-6 border-t border-slate-200 pt-4 text-xs text-slate-500">Nur fiktive Testdaten. Kein Zugang zu Live-Aufträgen oder zur produktiven Datenbank.</p>
      </section>
    </main>
  );
}
