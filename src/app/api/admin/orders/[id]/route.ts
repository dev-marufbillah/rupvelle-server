import { boot, err, ok, readJson } from "@/lib/api";
import { guard } from "@/lib/auth";
import { ORDER_STATUSES, Order } from "@/lib/models";
import { applyOrderStatus } from "@/lib/orderOps";
import { audit } from "@/lib/system";

export const runtime = "nodejs";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await boot();
  const g = await guard("orders");
  if ("error" in g) return err(g.error, g.status);
  const { id } = await ctx.params;
  const doc = await Order.findById(id).lean();
  if (!doc) return err("Order পাওয়া যায়নি", 404);
  return ok(doc);
}

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  await boot();
  const g = await guard("orders");
  if ("error" in g) return err(g.error, g.status);
  const { id } = await ctx.params;
  const doc = await Order.findById(id);
  if (!doc) return err("Order পাওয়া যায়নি", 404);
  const b = await readJson<Record<string, unknown>>(req);

  if (b.status !== undefined) {
    const status = String(b.status);
    if (!(ORDER_STATUSES as readonly string[]).includes(status)) return err("Invalid status", 422);
    if (status !== doc.status) {
      await applyOrderStatus(doc, status, g.admin, String(b.statusNote || ""));
    }
  }
  if (b.paymentStatus !== undefined && ["Paid", "Unpaid", "Failed", "Refunded"].includes(String(b.paymentStatus))) {
    doc.paymentStatus = String(b.paymentStatus) as typeof doc.paymentStatus;
  }
  if (b.trackingNumber !== undefined) doc.trackingNumber = String(b.trackingNumber);
  if (b.courier !== undefined) doc.courier = String(b.courier);
  if (b.notes !== undefined) doc.notes = String(b.notes);
  if (b.customer !== undefined) {
    const c = b.customer as Record<string, unknown>;
    doc.customer = {
      name: String(c.name ?? doc.customer.name),
      email: String(c.email ?? doc.customer.email),
      phone: String(c.phone ?? doc.customer.phone),
    };
  }
  if (b.shippingAddress !== undefined) {
    const a = b.shippingAddress as Record<string, unknown>;
    doc.shippingAddress = {
      name: String(a.name ?? doc.shippingAddress.name),
      phone: String(a.phone ?? doc.shippingAddress.phone),
      address: String(a.address ?? doc.shippingAddress.address),
      city: String(a.city ?? doc.shippingAddress.city),
      zone: String(a.zone ?? doc.shippingAddress.zone),
    };
  }
  await doc.save();
  await audit(g.admin, "order.update", "Order", id, `${doc.orderNo} → ${doc.status}`);
  return ok(doc);
}
