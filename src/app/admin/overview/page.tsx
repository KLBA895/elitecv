import { redirect } from "next/navigation";
import { getAdminContext } from "@/lib/admin-auth/server";
import AdminOrdersDashboard from "./AdminOrdersDashboard";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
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