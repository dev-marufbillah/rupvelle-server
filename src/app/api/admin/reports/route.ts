import { boot, csvResponse, err, ok, toCsv } from "@/lib/api";
import { guard } from "@/lib/auth";
import { Coupon, Order, Product, ReturnRequest, type IVariant } from "@/lib/models";

export const runtime = "nodejs";

const LIVE = (status: string) => status !== "Cancelled" && status !== "Refunded";

function bucketLabel(date: Date, period: string): string {
  if (period === "day") return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
  if (period === "week") {
    const d = new Date(date);
    const day = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - day);
    return "W/o " + d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
  }
  if (period === "month") return date.toLocaleDateString("en-GB", { month: "short", year: "numeric" });
  return String(date.getFullYear());
}

export async function GET(req: Request) {
  await boot();
  const g = await guard("reports");
  if ("error" in g) return err(g.error, g.status);
  const url = new URL(req.url);
  const type = url.searchParams.get("type") || "sales";
  const period = ["day", "week", "month", "year"].includes(url.searchParams.get("period") || "")
    ? String(url.searchParams.get("period"))
    : "day";
  const format = url.searchParams.get("format");
  const orders = await Order.find().lean();
  const live = orders.filter((o) => LIVE(o.status));

  const finish = (data: unknown, headers?: string[], rows?: (string | number)[][]) => {
    if (format === "csv" && headers && rows) return csvResponse(`rupvelle-report-${type}.csv`, toCsv(headers, rows));
    return ok(data);
  };

  if (type === "sales") {
    const map = new Map<string, { label: string; orders: number; revenue: number }>();
    for (const o of live) {
      const label = bucketLabel(new Date(o.createdAt), period);
      const cur = map.get(label) || { label, orders: 0, revenue: 0 };
      cur.orders += 1;
      cur.revenue += o.total;
      map.set(label, cur);
    }
    const rows = [...map.values()];
    return finish({ type, period, rows }, ["period", "orders", "revenue"], rows.map((r) => [r.label, r.orders, r.revenue]));
  }

  if (type === "revenue") {
    const collected = live.filter((o) => o.paymentStatus === "Paid").reduce((s, o) => s + o.total, 0);
    const outstanding = live.filter((o) => o.paymentStatus === "Unpaid").reduce((s, o) => s + o.total, 0);
    const failed = live.filter((o) => o.paymentStatus === "Failed").reduce((s, o) => s + o.total, 0);
    const discounts = live.reduce((s, o) => s + (o.discount || 0), 0);
    const shipping = live.reduce((s, o) => s + (o.shippingCharge || 0), 0);
    return finish({
      type,
      summary: { grossRevenue: live.reduce((s, o) => s + o.total, 0), collected, outstanding, failed, discounts, shipping },
    });
  }

  if (type === "profit") {
    let revenue = 0, cost = 0;
    const byProduct = new Map<string, { name: string; qty: number; revenue: number; cost: number }>();
    for (const o of live) for (const it of o.items) {
      revenue += it.price * it.qty;
      cost += (it.costPrice || 0) * it.qty;
      const cur = byProduct.get(it.productId) || { name: it.name, qty: 0, revenue: 0, cost: 0 };
      cur.qty += it.qty; cur.revenue += it.price * it.qty; cur.cost += (it.costPrice || 0) * it.qty;
      byProduct.set(it.productId, cur);
    }
    const rows = [...byProduct.values()].sort((a, b) => b.revenue - a.revenue);
    const profit = revenue - cost;
    return finish(
      { type, summary: { revenue, cost, profit, margin: revenue ? Math.round((profit / revenue) * 1000) / 10 : 0 }, rows },
      ["product", "qty", "revenue", "cost", "profit"],
      rows.map((r) => [r.name, r.qty, r.revenue, r.cost, r.revenue - r.cost]),
    );
  }

  if (type === "orders") {
    const byStatus = new Map<string, { count: number; value: number }>();
    const byPayment = new Map<string, { count: number; value: number }>();
    for (const o of orders) {
      const s = byStatus.get(o.status) || { count: 0, value: 0 };
      s.count += 1; s.value += o.total; byStatus.set(o.status, s);
      const p = byPayment.get(o.paymentStatus) || { count: 0, value: 0 };
      p.count += 1; p.value += o.total; byPayment.set(o.paymentStatus, p);
    }
    const rows = [...byStatus.entries()].map(([status, v]) => ({ status, ...v }));
    return finish(
      { type, byStatus: rows, byPayment: [...byPayment.entries()].map(([status, v]) => ({ status, ...v })) },
      ["status", "orders", "value"],
      rows.map((r) => [r.status, r.count, r.value]),
    );
  }

  if (type === "products" || type === "categories") {
    const map = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const o of live) for (const it of o.items) {
      const key = type === "products" ? it.productId : it.categoryName || "Uncategorised";
      const cur = map.get(key) || { name: type === "products" ? it.name : key, qty: 0, revenue: 0 };
      cur.qty += it.qty; cur.revenue += it.price * it.qty;
      map.set(key, cur);
    }
    const rows = [...map.values()].sort((a, b) => b.revenue - a.revenue);
    return finish({ type, rows }, [type === "products" ? "product" : "category", "qty", "revenue"], rows.map((r) => [r.name, r.qty, r.revenue]));
  }

  if (type === "customers") {
    const map = new Map<string, { name: string; phone: string; orders: number; spent: number }>();
    for (const o of live) {
      const cur = map.get(o.customer.phone) || { name: o.customer.name, phone: o.customer.phone, orders: 0, spent: 0 };
      cur.orders += 1; cur.spent += o.total;
      map.set(o.customer.phone, cur);
    }
    const rows = [...map.values()].sort((a, b) => b.spent - a.spent);
    return finish({ type, rows }, ["customer", "phone", "orders", "spent"], rows.map((r) => [r.name, r.phone, r.orders, r.spent]));
  }

  if (type === "inventory") {
    const products = await Product.find().lean();
    let units = 0, value = 0, low = 0, out = 0;
    const rows = products.map((p) => {
      const stock = p.variants.reduce((s: number, v: IVariant) => s + v.stock, 0);
      units += stock;
      value += stock * (p.costPrice || 0);
      const pLow = p.variants.filter((v: IVariant) => v.stock > 0 && v.stock <= p.lowStockThreshold).length;
      const pOut = p.variants.filter((v: IVariant) => v.stock <= 0).length;
      low += pLow; out += pOut;
      return { name: p.name, sku: p.sku, stock, costPrice: p.costPrice, stockValue: stock * (p.costPrice || 0), lowVariants: pLow, outVariants: pOut };
    });
    return finish(
      { type, summary: { products: products.length, units, stockValue: value, lowVariants: low, outVariants: out }, rows },
      ["product", "sku", "stock", "costPrice", "stockValue"],
      rows.map((r) => [r.name, r.sku, r.stock, r.costPrice, r.stockValue]),
    );
  }

  if (type === "coupons") {
    const coupons = await Coupon.find().lean();
    const rows = coupons.map((c) => ({
      code: c.code, type: c.type, value: c.value, used: c.usedCount,
      limit: c.usageLimit, active: c.active,
      usagePct: c.usageLimit > 0 ? Math.round((c.usedCount / c.usageLimit) * 100) : 0,
    }));
    return finish({ type, rows }, ["code", "type", "value", "used", "limit", "usagePct"], rows.map((r) => [r.code, r.type, r.value, r.used, r.limit, r.usagePct]));
  }

  if (type === "returns") {
    const reqs = await ReturnRequest.find().lean();
    const byStatus = new Map<string, number>();
    const byType = new Map<string, number>();
    for (const r of reqs) {
      byStatus.set(r.status, (byStatus.get(r.status) || 0) + 1);
      byType.set(r.type, (byType.get(r.type) || 0) + 1);
    }
    const rows = [...byType.entries()].map(([type, count]) => ({ type, count }));
    return finish({ type, total: reqs.length, byStatus: [...byStatus.entries()].map(([status, count]) => ({ status, count })), rows });
  }

  return err("অজানা report type", 422);
}
