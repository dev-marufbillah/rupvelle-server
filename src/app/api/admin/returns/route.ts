import { boot, err, listQuery, ok, paged, readJson } from "@/lib/api";
import { guard } from "@/lib/auth";
import { Order, ReturnRequest, type IOrderItem } from "@/lib/models";
import { audit, notify } from "@/lib/system";

export const runtime = "nodejs";

export async function GET(req: Request) {
  await boot();
  const g = await guard("returns");
  if ("error" in g) return err(g.error, g.status);
  const q = listQuery(req);
  const url = new URL(req.url);
  const filter: Record<string, unknown> = {};
  if (url.searchParams.get("status")) filter.status = url.searchParams.get("status");
  if (url.searchParams.get("type")) filter.type = url.searchParams.get("type");
  if (q.q) {
    const rx = new RegExp(q.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ orderNo: rx }, { customerName: rx }, { customerPhone: rx }];
  }
  const [items, total] = await Promise.all([
    ReturnRequest.find(filter).sort({ createdAt: -1 }).skip(q.skip).limit(q.limit).lean(),
    ReturnRequest.countDocuments(filter),
  ]);
  return ok(paged(items, total, q));
}

export async function POST(req: Request) {
  await boot();
  const g = await guard("returns");
  if ("error" in g) return err(g.error, g.status);
  const b = await readJson<Record<string, unknown>>(req);
  const orderId = String(b.orderId || "");
  const order = await Order.findById(orderId).lean();
  if (!order) return err("Order পাওয়া যায়নি", 404);
  const type = ["return", "exchange", "refund"].includes(String(b.type)) ? String(b.type) : "return";
  const doc = await ReturnRequest.create({
    orderId,
    orderNo: order.orderNo,
    customerName: String(b.customerName || order.customer.name),
    customerPhone: String(b.customerPhone || order.customer.phone),
    itemSummary: String(b.itemSummary || order.items.map((i: IOrderItem) => `${i.name} (${i.size}/${i.color}) x${i.qty}`).join(", ")),
    type,
    reason: String(b.reason || ""),
    condition: String(b.condition || ""),
    status: "requested",
    refundStatus: "none",
    exchangeOrderId: "",
    adminNote: "",
  });
  await notify("return", `New ${type} request for ${order.orderNo}`, doc.reason, "").catch(() => null);
  await audit(g.admin, "return.create", "Return", String(doc._id), `${type} ${order.orderNo}`);
  return ok(doc, 201);
}
