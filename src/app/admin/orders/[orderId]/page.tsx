import { redirect } from "next/navigation";
import { getAdminContext } from "@/lib/admin-auth/server";
import OrderDetailClient from "./OrderDetailClient";

export const dynamic = "force-dynamic";

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const admin = await getAdminContext();

  if (!admin) {
    redirect("/admin/login");
  }

  const { orderId } = await params;

  return (
    <OrderDetailClient
      orderId={orderId}
      email={admin.email}
      role={admin.role}
    />
  );
}