import type { Metadata } from "next";
import AdminShell from "@/components/admin/AdminShell";
import { LangProvider } from "@/components/admin/lang";
import { ToastProvider } from "@/components/admin/ui";

export const metadata: Metadata = {
  title: "RUPVELLE — Admin",
  description:
    "RUPVELLE enterprise admin: dashboard, products, orders, customers, inventory, marketing, content, reports, staff and settings — one secure login.",
};

/**
 * RUPVELLE server admin panel (separate website).
 * All data flows through /api/admin/* → MongoDB with server-side
 * RBAC, pricing and stock validation. No fake data is seeded.
 */
export default function AdminPage() {
  return (
    <LangProvider>
      <ToastProvider>
        <AdminShell />
      </ToastProvider>
    </LangProvider>
  );
}
