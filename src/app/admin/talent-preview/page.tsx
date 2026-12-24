import type { Metadata } from "next";
import { requirePreviewAdmin } from "@/lib/admin-auth/preview-access";

import TalentSearchPreview from "@/components/TalentSearchPreview";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "EliteCV Talent Search – Interne Vorschau",
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
  alternates: { canonical: null },
  openGraph: null,
  twitter: null,
};

export default async function TalentPreviewPage() {
  await requirePreviewAdmin("/admin/talent-preview");
  return <TalentSearchPreview />;
}
