import { redirect } from "next/navigation";
import { getAdminContext } from "@/lib/admin-auth/server";
import AdminOrdersDashboard from "@/app/admin/overview/AdminOrdersDashboard";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage() {
  const admin = await getAdminContext();

  if (!admin) {
    redirect("/admin/login");
  }

  return (
    <AdminOrdersDashboard
      email={admin.email}
      role={admin.role}
    />
  );
}