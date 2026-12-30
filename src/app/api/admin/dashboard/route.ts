import { boot, err, ok } from "@/lib/api";
import { guard } from "@/lib/auth";
import { Customer, Order, Product } from "@/lib/models";

export const runtime = "nodejs";

const CANCELLED = ["Cancelled"];

function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export async function GET() {
  await boot();
  const g = await guard("dashboard");
  if ("error" in g) return err(g.error, g.status);

  const now = new Date();
  const todayStart = startOfDay(now);
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const orders = await Order.find().lean();
  const live = orders.filter((o) => !CANCELLED.includes(o.status));
  const revenue = live.reduce((s, o) => s + o.total, 0);
  const collected = live.filter((o) => o.paymentStatus === "Paid").reduce((s, o) => s + o.total, 0);
  const todayOrders = orders.filter((o) => new Date(o.createdAt) >= todayStart);
  const todaySales = todayOrders.filter((o) => !CANCELLED.includes(o.status)).reduce((s, o) => s + o.total, 0);
  const monthOrders = orders.filter((o) => new Date(o.createdAt) >= monthStart);
  const monthSales = monthOrders.filter((o) => !CANCELLED.includes(o.status)).reduce((s, o) => s + o.total, 0);

  const statusCounts: Record<string, number> = {};
  for (const o of orders) statusCounts[o.status] = (statusCounts[o.status] || 0) + 1;

  // Sales chart — last 14 days (real order totals, cancelled excluded)
  const chart: { label: string; revenue: number; orders: number }[] = [];
  for (let i = 13; i >= 0; i--) {
    const day = startOfDay(new Date(now.getTime() - i * 86400000));
    const next = new Date(day.getTime() + 86400000);
    const inDay = live.filter((o) => {
      const c = new Date(o.createdAt);
      return c >= day && c < next;
    });
    chart.push({
      label: day.toLocaleDateString("en-GB", { day: "2-digit", month: "short" }),
      revenue: inDay.reduce((s, o) => s + o.total, 0),
      orders: inDay.length,
    });
  }

  // Best sellers + top categories from real order items
  const byProduct = new Map<string, { name: string; qty: number; revenue: number }>();
  const byCategory = new Map<string, number>();
  for (const o of live) {
    for (const it of o.items) {
      const cur = byProduct.get(it.productId) || { name: it.name, qty: 0, revenue: 0 };
      cur.qty += it.qty;
      cur.revenue += it.price * it.qty;
      byProduct.set(it.productId, cur);
      byCategory.set(it.categoryName || "Uncategorised", (byCategory.get(it.categoryName || "Uncategorised") || 0) + it.price * it.qty);
    }
  }
  const bestSellers = [...byProduct.values()].sort((a, b) => b.qty - a.qty).slice(0, 5);
  const topCategories = [...byCategory.entries()]
    .map(([name, revenue]) => ({ name, revenue }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);

  // Stock alerts
  const products = await Product.find().lean();
  const lowStock: { productId: string; name: string; variant: string; stock: number; threshold: number }[] = [];
  const outOfStock: { productId: string; name: string; variant: string }[] = [];
  for (const p of products) {
    for (const v of p.variants) {
      const label = `${v.size} / ${v.color}`;
      if (v.stock <= 0) outOfStock.push({ productId: String(p._id), name: p.name, variant: label });
      else if (v.stock <= p.lowStockThreshold)
        lowStock.push({ productId: String(p._id), name: p.name, variant: label, stock: v.stock, threshold: p.lowStockThreshold });
    }
  }

  const recentOrders = await Order.find().sort({ createdAt: -1 }).limit(5).lean();
  const recentCustomers = await Customer.find().sort({ createdAt: -1 }).limit(5).lean();

  return ok({
    kpis: {
      revenue,
      collected,
      totalOrders: orders.length,
      totalCustomers: await Customer.countDocuments(),
      totalProducts: products.length,
      todaySales,
      todayOrders: todayOrders.length,
      monthSales,
      monthOrders: monthOrders.length,
      pendingOrders: statusCounts["Pending"] || 0,
    },
    statusCounts,
    chart,
    bestSellers,
    topCategories,
    lowStock: lowStock.slice(0, 10),
    lowStockCount: lowStock.length,
    outOfStock: outOfStock.slice(0, 10),
    outOfStockCount: outOfStock.length,
    recentOrders,
    recentCustomers,
  });
}
