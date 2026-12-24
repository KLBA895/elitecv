import type { Metadata } from "next";
import { requirePreviewAdmin } from "@/lib/admin-auth/preview-access";
import { previewDestination } from "@/lib/admin-auth/preview-session";
import { notFound } from "next/navigation";
import InterviewWorkspacePreview from "@/components/InterviewWorkspacePreview";
import type { Market } from "@/lib/markets";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "EliteCV – Interview-Werkstatt (Vorschau)",
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
  alternates: { canonical: null },
  openGraph: null,
  twitter: null,
};

export default async function InterviewPreviewPage({ searchParams }: { searchParams: Promise<{ order?: string | string[] }> }) {
  const { order } = await searchParams;
  await requirePreviewAdmin(previewDestination("/admin/interview-preview", order));
  let initialMarket: Market = "CH";
  let orderRef: string | undefined;
  if (order !== undefined) {
    if (typeof order !== "string" || !/^TEST-(CH|DE|AT)-(?:[0-9]{4}|[a-f0-9]{12})$/.test(order)) notFound();
    orderRef = order;
    initialMarket = order.split("-")[1] as Market;
  }
  return <InterviewWorkspacePreview initialMarket={initialMarket} orderRef={orderRef} />;
}
