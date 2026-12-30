import { boot, err, listQuery, ok, paged, VIP_THRESHOLD } from "@/lib/api";
import { guard } from "@/lib/auth";
import { Customer, Order } from "@/lib/models";

export const runtime = "nodejs";

export async function GET(req: Request) {
  await boot();
  const g = await guard("customers");
  if ("error" in g) return err(g.error, g.status);
  const q = listQuery(req);
  const url = new URL(req.url);

  const filter: Record<string, unknown> = {};
  if (q.q) {
    const rx = new RegExp(q.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ name: rx }, { phone: rx }, { email: rx }];
  }
  if (url.searchParams.get("blocked") === "true") filter.blocked = true;

  const customers = await Customer.find(filter).lean();

  // Real totals from orders (cancelled excluded from spend)
  const agg = await Order.aggregate([
    { $match: { status: { $ne: "Cancelled" } } },
    { $group: { _id: "$customer.phone", orderCount: { $sum: 1 }, spent: { $sum: "$total" } } },
  ]);
  const totals = new Map(agg.map((a) => [String(a._id), { orders: a.orderCount as number, spent: a.spent as number }]));

  let rows = customers.map((c) => {
    const t = totals.get(c.phone) || { orders: 0, spent: 0 };
    return { ...c, orderCount: t.orders, totalSpent: t.spent, vip: t.spent >= VIP_THRESHOLD };
  });

  if (url.searchParams.get("vip") === "true") rows = rows.filter((r) => r.vip);

  const sortKey = q.sort;
  if (sortKey === "spent") rows.sort((a, b) => (b.totalSpent - a.totalSpent) * q.dir);
  else if (sortKey === "orders") rows.sort((a, b) => (b.orderCount - a.orderCount) * q.dir);
  else rows.sort((a, b) => (new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()) * (q.dir === 1 ? -1 : 1));

  const total = rows.length;
  const items = rows.slice(q.skip, q.skip + q.limit);
  return ok(paged(items, total, q));
}
