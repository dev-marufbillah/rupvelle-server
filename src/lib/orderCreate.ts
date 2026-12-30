import { Category, Coupon, Customer, Order, Product, type IOrder } from "./models";
import { adjustStock } from "./orderOps";
import { getSetting, notify } from "./system";
import { nextOrderNo } from "./api";

export interface OrderInputItem {
  productId: string;
  variantIndex: number;
  qty: number;
}

export interface CreateOrderInput {
  customer: { name: string; email: string; phone: string };
  shippingAddress: { name: string; phone: string; address: string; city: string; zone: string };
  items: OrderInputItem[];
  couponCode?: string;
  paymentMethod?: string;
  source?: "admin" | "store" | "system";
  notes?: string;
  actorLabel: string;
}

type Result = { order: IOrder } | { error: string };

const DEFAULT_SHIPPING = { insideDhaka: 60, outsideDhaka: 120, freeAbove: 3000 };

/**
 * Builds an order with server-side pricing: prices, discounts,
 * shipping and totals are always recomputed from database records.
 * Client-sent prices are never trusted. Stock is validated and
 * deducted atomically per item; failure aborts the whole order.
 */
export async function createOrder(input: CreateOrderInput): Promise<Result> {
  if (!input.items?.length) return { error: "Order-এ কোনো item নেই" };
  if (!input.customer?.name?.trim() || !input.customer?.phone?.trim())
    return { error: "Customer name ও phone প্রয়োজন" };

  const enriched: IOrder["items"] = [];
  let subtotal = 0;

  for (const raw of input.items) {
    const product = await Product.findById(raw.productId);
    if (!product) return { error: `Product পাওয়া যায়নি: ${raw.productId}` };
    const variant = product.variants[raw.variantIndex];
    if (!variant) return { error: `${product.name}: variant পাওয়া যায়নি` };
    const qty = Math.max(1, Math.round(Number(raw.qty) || 0));
    if (variant.stock < qty)
      return { error: `${product.name} (${variant.size}/${variant.color}): stock ${variant.stock}, চাওয়া ${qty}` };
    const price = Math.max(0, product.salePrice + (variant.priceDelta || 0));
    let categoryName = product.subcategory || "";
    if (!categoryName && product.categoryId) {
      const cat = await Category.findById(product.categoryId).lean();
      categoryName = cat?.name || "";
    }
    enriched.push({
      productId: String(product._id),
      name: product.name,
      size: variant.size,
      color: variant.color,
      qty,
      price,
      costPrice: product.costPrice || 0,
      categoryName,
      variantIndex: raw.variantIndex,
    });
    subtotal += price * qty;
  }

  // Coupon (server-validated)
  let discount = 0;
  let freeShipping = false;
  let couponCode = "";
  const code = (input.couponCode || "").trim().toUpperCase();
  if (code) {
    const coupon = await Coupon.findOne({ code });
    if (!coupon || !coupon.active) return { error: "Coupon সক্রিয় নেই" };
    if (coupon.expiry && new Date(coupon.expiry) < new Date()) return { error: "Coupon-এর মেয়াদ শেষ" };
    if (coupon.usageLimit > 0 && coupon.usedCount >= coupon.usageLimit) return { error: "Coupon-এর ব্যবহার সীমা শেষ" };
    if (subtotal < (coupon.minOrder || 0)) return { error: `Coupon-এর জন্য সর্বনিম্ন অর্ডার ৳${coupon.minOrder}` };
    if (coupon.type === "percent") discount = Math.round((subtotal * coupon.value) / 100 * 100) / 100;
    else if (coupon.type === "fixed") discount = Math.min(coupon.value, subtotal);
    else if (coupon.type === "free_shipping") freeShipping = true;
    couponCode = coupon.code;
    coupon.usedCount += 1;
    await coupon.save();
  }

  const shippingSetting = await getSetting("shipping", DEFAULT_SHIPPING);
  const afterDiscount = Math.max(0, subtotal - discount);
  let shippingCharge = input.shippingAddress?.zone === "inside" ? shippingSetting.insideDhaka : shippingSetting.outsideDhaka;
  if (freeShipping || afterDiscount >= (shippingSetting.freeAbove || Infinity)) shippingCharge = 0;

  const orderNo = await nextOrderNo();

  // Deduct stock (validated above)
  for (const item of enriched) {
    const r = await adjustStock(item.productId, item.variantIndex, -item.qty, `Order ${orderNo}`, input.actorLabel);
    if (!r.ok) return { error: r.error || "Stock update ব্যর্থ" };
  }

  const order = await Order.create({
    orderNo,
    customer: {
      name: input.customer.name.trim(),
      email: (input.customer.email || "").trim(),
      phone: input.customer.phone.trim(),
    },
    shippingAddress: {
      name: input.shippingAddress?.name || input.customer.name,
      phone: input.shippingAddress?.phone || input.customer.phone,
      address: input.shippingAddress?.address || "",
      city: input.shippingAddress?.city || "",
      zone: input.shippingAddress?.zone === "inside" ? "inside" : "outside",
    },
    items: enriched,
    subtotal,
    discount,
    shippingCharge,
    total: afterDiscount + shippingCharge,
    paymentMethod: input.paymentMethod || "cod",
    paymentStatus: "Unpaid",
    status: "Pending",
    statusHistory: [{ status: "Pending", at: new Date(), note: "Order created", by: input.actorLabel }],
    trackingNumber: "",
    courier: "",
    notes: input.notes || "",
    couponCode,
    source: input.source || "admin",
  });

  // Customer upsert by phone (real record from every order)
  const existing = await Customer.findOne({ phone: input.customer.phone.trim() });
  const addr = order.shippingAddress;
  if (existing) {
    if (input.customer.email && !existing.email) existing.email = input.customer.email.trim();
    if (addr.address) {
      existing.addresses.push({ label: "Delivery", name: addr.name, phone: addr.phone, address: addr.address, city: addr.city });
      existing.addresses = existing.addresses.slice(-5);
    }
    await existing.save();
  } else {
    await Customer.create({
      name: input.customer.name.trim(),
      email: (input.customer.email || "").trim(),
      phone: input.customer.phone.trim(),
      addresses: addr.address ? [{ label: "Delivery", name: addr.name, phone: addr.phone, address: addr.address, city: addr.city }] : [],
      notes: "",
      blocked: false,
    });
  }

  await notify("order", `New order ${orderNo}`, `${order.customer.name} · ৳${order.total}`, "").catch(() => null);
  return { order };
}
