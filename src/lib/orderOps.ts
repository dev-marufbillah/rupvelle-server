import { InventoryLog, Order, Product, type IOrder } from "./models";
import { notify } from "./system";
import type { SessionAdmin } from "./auth";

/**
 * Shared order stock/status logic used by single + bulk updates.
 * Stock is deducted at creation; cancelling restores it (once).
 * Cash-on-Delivery orders become Paid automatically on delivery.
 */

export async function adjustStock(
  productId: string,
  variantIndex: number,
  delta: number,
  reason: string,
  by: string,
): Promise<{ ok: boolean; error?: string }> {
  const product = await Product.findById(productId);
  if (!product) return { ok: false, error: "Product not found" };
  const variant = product.variants[variantIndex];
  if (!variant) return { ok: false, error: "Variant not found" };
  const before = variant.stock;
  const after = before + delta;
  if (after < 0) return { ok: false, error: "Insufficient stock" };
  variant.stock = after;
  await product.save();
  await InventoryLog.create({
    productId,
    productName: product.name,
    variantLabel: `${variant.size} / ${variant.color}`,
    delta,
    before,
    after,
    reason,
    by,
  }).catch(() => null);
  return { ok: true };
}

export async function restoreOrderStock(order: IOrder, by: string): Promise<void> {
  for (const item of order.items) {
    if (item.variantIndex >= 0) {
      await adjustStock(item.productId, item.variantIndex, item.qty, `Cancel ${order.orderNo}`, by);
    }
  }
}

export async function applyOrderStatus(
  order: IOrder,
  status: string,
  actor: SessionAdmin,
  note = "",
): Promise<IOrder> {
  const prev = order.status;
  order.status = status as IOrder["status"];
  order.statusHistory.push({
    status,
    at: new Date(),
    note,
    by: `${actor.name} <${actor.email}>`,
  });
  if (status === "Cancelled" && prev !== "Cancelled") {
    await restoreOrderStock(order, actor.email);
  }
  if (status === "Refunded") order.paymentStatus = "Refunded";
  if (
    status === "Delivered" &&
    order.paymentMethod === "cod" &&
    order.paymentStatus === "Unpaid"
  ) {
    order.paymentStatus = "Paid";
  }
  await order.save();
  await notify(
    "order",
    `Order ${order.orderNo}: ${status}`,
    `${order.customer.name} · ৳${order.total}`,
    "",
  ).catch(() => null);
  return order;
}

export { Order };
