import type { Metadata } from "next";
import { requirePreviewAdmin } from "@/lib/admin-auth/preview-access";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "EliteCV – Administration (lokal)",
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
  alternates: { canonical: null }, openGraph: null, twitter: null,
};

const modules = [
  { title: "Auftragsverwaltung", description: "DACH-Testaufträge, Zahlungsstatus, Bearbeitung und Qualitätsprüfung.", href: "/admin/dach-preview" },
  { title: "Interview-Werkstatt", description: "Stellenspezifische Gesprächsvorbereitung, Interviewleitfaden und Checkliste.", href: "/admin/interview-preview" },
  { title: "Talent Search", description: "Testfirmen, Suchmandate, Kompetenzvergleich, Kandidatendossiers und Vermittlungsstatus.", href: "/admin/talent-preview" },
];

export default async function PreviewAdminHome() {
  await requirePreviewAdmin("/admin/preview");
  return (
    <main lang="de" className="min-h-screen bg-[#F6F7F9] text-[#0A1F44]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-5 lg:px-10">
          <p className="text-2xl font-bold">Elite<span className="text-[#99772B]">CV</span></p>
          <form method="post" action="/admin/preview-logout">
            <button type="submit" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold hover:bg-slate-50">Abmelden</button>
          </form>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-5 py-8 lg:px-10">
        <h1 className="text-3xl font-bold">EliteCV – Administration</h1>
        <p className="mt-2 text-sm text-slate-600">Interne Testumgebung für Schweiz, Deutschland und Österreich.</p>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {modules.map((item) => (
            <a href={item.href} key={item.href} className="flex min-h-44 flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-[#C9A95A]">
              <h2 className="text-lg font-semibold">{item.title}</h2>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">{item.description}</p>
              <span className="mt-5 font-semibold text-[#896923]">Öffnen →</span>
            </a>
          ))}
        </div>
        <section className="mt-6 rounded-xl border border-[#C9A95A]/50 bg-[#FCFAF3] p-5">
          <h2 className="font-semibold">Datenhaltung</h2>
          <dl className="mt-3 grid gap-4 text-sm sm:grid-cols-2">
            <div><dt className="font-semibold">Testaufträge</dt><dd className="mt-1 text-slate-600">Lokal im Browser gespeichert.</dd></div>
            <div><dt className="font-semibold">Interview &amp; Talent Search</dt><dd className="mt-1 text-slate-600">Flüchtige Testdaten; beim Verlassen gehen Änderungen verloren.</dd></div>
            <div><dt className="font-semibold">Datenbank</dt><dd className="mt-1 text-slate-600">Nicht verbunden. Keine produktiven Kundendaten.</dd></div>
            <div><dt className="font-semibold">Testlogin</dt><dd className="mt-1 text-slate-600">Lokale Sitzung, maximal eine Stunde gültig.</dd></div>
          </dl>
        </section>
      </div>
    </main>
  );
}
