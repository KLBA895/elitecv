import { notFound } from "next/navigation";
import { PricingPreview } from "@/components/PricingCatalog";

export default function DachPreviewPage() {
  if (process.env.NODE_ENV !== "development") {
    notFound();
  }

  return <PricingPreview />;
}