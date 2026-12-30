import { boot, err, ok, readJson } from "@/lib/api";
import { guard } from "@/lib/auth";
import { Customer, Order } from "@/lib/models";
import { audit } from "@/lib/system";
import { VIP_THRESHOLD } from "@/lib/api";

export const runtime = "nodejs";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await boot();
  const g = await guard("customers");
  if ("error" in g) return err(g.error, g.status);
  const { id } = await ctx.params;
  const doc = await Customer.findById(id).lean();
  if (!doc) return err("Customer পাওয়া যায়নি", 404);
  const orders = await Order.find({ "customer.phone": doc.phone }).sort({ createdAt: -1 }).lean();
  const totalSpent = orders.filter((o) => o.status !== "Cancelled").reduce((s, o) => s + o.total, 0);
  return ok({ ...doc, orders, orderCount: orders.length, totalSpent, vip: totalSpent >= VIP_THRESHOLD });
}

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  await boot();
  const g = await guard("customers");
  if ("error" in g) return err(g.error, g.status);
  const { id } = await ctx.params;
  const doc = await Customer.findById(id);
  if (!doc) return err("Customer পাওয়া যায়নি", 404);
  const b = await readJson<Record<string, unknown>>(req);
  if (b.name !== undefined) doc.name = String(b.name).trim() || doc.name;
  if (b.email !== undefined) doc.email = String(b.email).trim();
  if (b.notes !== undefined) doc.notes = String(b.notes);
  if (b.blocked !== undefined) doc.blocked = !!b.blocked;
  await doc.save();
  await audit(g.admin, "customer.update", "Customer", id, `${doc.name} · blocked=${doc.blocked}`);
  return ok(doc);
}
