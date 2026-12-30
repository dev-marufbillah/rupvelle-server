import { boot, csvResponse, err, toCsv } from "@/lib/api";
import { guard } from "@/lib/auth";
import { Customer, Order } from "@/lib/models";

export const runtime = "nodejs";

export async function GET() {
  await boot();
  const g = await guard("customers");
  if ("error" in g) return err(g.error, g.status);
  const customers = await Customer.find().sort({ createdAt: 1 }).lean();
  const agg = await Order.aggregate([
    { $match: { status: { $ne: "Cancelled" } } },
    { $group: { _id: "$customer.phone", orderCount: { $sum: 1 }, spent: { $sum: "$total" } } },
  ]);
  const totals = new Map(agg.map((a) => [String(a._id), a]));
  const csv = toCsv(
    ["name", "email", "phone", "orders", "totalSpent", "blocked", "vip", "createdAt"],
    customers.map((c) => {
      const t = totals.get(c.phone) as { orderCount: number; spent: number } | undefined;
      const spent = t?.spent || 0;
      return [c.name, c.email, c.phone, t?.orderCount || 0, spent, c.blocked ? "yes" : "no", spent >= 10000 ? "yes" : "no", new Date(c.createdAt).toISOString()];
    }),
  );
  return csvResponse("rupvelle-customers.csv", csv);
}
