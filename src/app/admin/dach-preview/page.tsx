import type { Metadata } from "next";
import { requirePreviewAdmin } from "@/lib/admin-auth/preview-access";
import { previewDestination } from "@/lib/admin-auth/preview-session";

import AdminDashboardPreview from "@/components/AdminDashboardPreview";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "EliteCV – Administration (Vorschau)",
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
  alternates: { canonical: null },
  openGraph: null,
  twitter: null,
};

export default async function AdminDachPreviewPage({ searchParams }: {
  searchParams: Promise<{ order?: string | string[] }>;
}) {
  const { order } = await searchParams;
  await requirePreviewAdmin(previewDestination("/admin/dach-preview", order));
  return <AdminDashboardPreview />;
}
