import { boot, err, listQuery, ok, paged, readJson } from "@/lib/api";
import { guard } from "@/lib/auth";
import { ORDER_STATUSES, Order } from "@/lib/models";
import { createOrder, type OrderInputItem } from "@/lib/orderCreate";
import { audit } from "@/lib/system";

export const runtime = "nodejs";

export async function GET(req: Request) {
  await boot();
  const g = await guard("orders");
  if ("error" in g) return err(g.error, g.status);
  const q = listQuery(req);
  const url = new URL(req.url);
  const filter: Record<string, unknown> = {};
  const status = url.searchParams.get("status");
  if (status && (ORDER_STATUSES as readonly string[]).includes(status)) filter.status = status;
  const paymentStatus = url.searchParams.get("paymentStatus");
  if (paymentStatus) filter.paymentStatus = paymentStatus;
  if (q.q) {
    const rx = new RegExp(q.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ orderNo: rx }, { "customer.name": rx }, { "customer.phone": rx }, { "customer.email": rx }];
  }
  const sort: Record<string, 1 | -1> = { [q.sort === "createdAt" ? "createdAt" : "createdAt"]: q.dir };
  const [items, total] = await Promise.all([
    Order.find(filter).sort(sort).skip(q.skip).limit(q.limit).lean(),
    Order.countDocuments(filter),
  ]);
  return ok(paged(items, total, q));
}

/** Manual order creation (admin) — all pricing/stock server-validated. */
export async function POST(req: Request) {
  await boot();
  const g = await guard("orders");
  if ("error" in g) return err(g.error, g.status);
  const b = await readJson<{
    customer?: { name: string; email: string; phone: string };
    shippingAddress?: { name: string; phone: string; address: string; city: string; zone: string };
    items?: OrderInputItem[];
    couponCode?: string;
    paymentMethod?: string;
    notes?: string;
  }>(req);
  const result = await createOrder({
    customer: b.customer || { name: "", email: "", phone: "" },
    shippingAddress: b.shippingAddress || { name: "", phone: "", address: "", city: "", zone: "outside" },
    items: (b.items || []).map((i) => ({
      productId: String(i.productId),
      variantIndex: Number(i.variantIndex) || 0,
      qty: Math.max(1, Number(i.qty) || 1),
    })),
    couponCode: b.couponCode,
    paymentMethod: b.paymentMethod || "cod",
    source: "admin",
    notes: b.notes || "",
    actorLabel: `${g.admin.name} <${g.admin.email}>`,
  });
  if ("error" in result) return err(result.error, 422);
  await audit(g.admin, "order.create", "Order", String(result.order._id), result.order.orderNo);
  return ok(result.order, 201);
}
