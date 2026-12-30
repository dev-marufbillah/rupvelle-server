import { boot, err, ok, readJson } from "@/lib/api";
import { guard } from "@/lib/auth";
import { Order, ReturnRequest, type IOrderItem } from "@/lib/models";
import { createOrder } from "@/lib/orderCreate";
import { audit, notify } from "@/lib/system";

export const runtime = "nodejs";

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  await boot();
  const g = await guard("returns");
  if ("error" in g) return err(g.error, g.status);
  const { id } = await ctx.params;
  const doc = await ReturnRequest.findById(id);
  if (!doc) return err("Return request পাওয়া যায়নি", 404);
  const b = await readJson<Record<string, unknown>>(req);

  if (b.status !== undefined && ["requested", "approved", "rejected", "completed"].includes(String(b.status)))
    doc.status = String(b.status) as typeof doc.status;
  if (b.refundStatus !== undefined && ["none", "pending", "done"].includes(String(b.refundStatus)))
    doc.refundStatus = String(b.refundStatus) as typeof doc.refundStatus;
  if (b.adminNote !== undefined) doc.adminNote = String(b.adminNote);

  // Exchange: create a replacement order from the original items
  if (doc.type === "exchange" && doc.status === "approved" && !doc.exchangeOrderId) {
    const original = await Order.findById(doc.orderId).lean();
    if (!original) return err("মূল order পাওয়া যায়নি", 404);
    const result = await createOrder({
      customer: original.customer,
      shippingAddress: original.shippingAddress,
      items: original.items.map((i: IOrderItem) => ({ productId: i.productId, variantIndex: i.variantIndex, qty: i.qty })),
      paymentMethod: original.paymentMethod,
      source: "admin",
      notes: `Exchange for ${original.orderNo} (return ${doc._id})`,
      actorLabel: `${g.admin.name} <${g.admin.email}>`,
    });
    if ("error" in result) return err("Exchange order তৈরি হয়নি: " + result.error, 422);
    doc.exchangeOrderId = String(result.order._id);
    await notify("return", `Exchange order ${result.order.orderNo} created`, `For ${original.orderNo}`, "").catch(() => null);
  }

  if (doc.type === "refund" && doc.status === "approved" && doc.refundStatus === "none")
    doc.refundStatus = "pending";

  await doc.save();
  await audit(g.admin, "return.update", "Return", id, `${doc.type} → ${doc.status}`);
  return ok(doc);
}
