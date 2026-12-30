"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle, ArrowRight, Banknote, CalendarDays, CircleX, Layers,
  Package, Plus, ShoppingBag, TrendingUp, Users,
} from "lucide-react";
import { api, bdt, fmtDay, type Order } from "./api";
import { Badge, Btn, Card, ORDER_TONES, PageHead, Spinner, useToast } from "./ui";
import { useLang } from "./lang";

interface DashboardData {
  kpis: {
    revenue: number; collected: number; totalOrders: number; totalCustomers: number;
    totalProducts: number; todaySales: number; todayOrders: number;
    monthSales: number; monthOrders: number; pendingOrders: number;
  };
  statusCounts: Record<string, number>;
  chart: { label: string; revenue: number; orders: number }[];
  bestSellers: { name: string; qty: number; revenue: number }[];
  topCategories: { name: string; revenue: number }[];
  lowStock: { productId: string; name: string; variant: string; stock: number; threshold: number }[];
  lowStockCount: number;
  outOfStock: { productId: string; name: string; variant: string }[];
  outOfStockCount: number;
  recentOrders: Order[];
  recentCustomers: { _id: string; name: string; phone: string; createdAt: string }[];
}

export default function DashboardView({ go }: { go: (v: string) => void }) {
  const { t } = useLang();
  const toast = useToast();
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    api.get<DashboardData>("/dashboard")
      .then(setData)
      .catch((e) => toast.push(e instanceof Error ? e.message : "লোড হয়নি", "err"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!data) return (<><PageHead title={t("dashboard")} /><Spinner label="ড্যাশবোর্ড লোড হচ্ছে…" /></>);

  const k = data.kpis;
  const maxChart = Math.max(1, ...data.chart.map((c) => c.revenue));
  const kpis = [
    { icon: Banknote, label: "Total Revenue", value: bdt(k.revenue), sub: `Collected ${bdt(k.collected)}` },
    { icon: ShoppingBag, label: "Orders", value: String(k.totalOrders), sub: `${k.pendingOrders} pending` },
    { icon: Users, label: "Customers", value: String(k.totalCustomers), sub: `${k.todayOrders} orders today` },
    { icon: Package, label: "Products", value: String(k.totalProducts), sub: `${data.outOfStockCount} variants out of stock` },
    { icon: TrendingUp, label: "Today's Sales", value: bdt(k.todaySales), sub: `${k.todayOrders} orders` },
    { icon: CalendarDays, label: "This Month", value: bdt(k.monthSales), sub: `${k.monthOrders} orders` },
  ];
  const statusEntries = Object.entries(data.statusCounts).sort((a, b) => b[1] - a[1]);
  const maxStatus = Math.max(1, ...statusEntries.map(([, n]) => n));

  return (
    <div>
      <PageHead
        title={t("dashboard")}
        sub="RUPVELLE business at a glance — সব সংখ্যা সরাসরি database-এর আসল order থেকে।"
        actions={
          <>
            <Btn onClick={() => go("products")}><Plus className="h-4 w-4" aria-hidden="true" /> Product</Btn>
            <Btn variant="outline" onClick={() => go("orders")}>Orders দেখুন <ArrowRight className="h-4 w-4" aria-hidden="true" /></Btn>
          </>
        }
      />

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        {kpis.map((s) => (
          <Card key={s.label} className="p-4">
            <s.icon className="h-5 w-5 text-gold" aria-hidden="true" />
            <p className="font-display mt-2.5 truncate text-[26px] font-semibold leading-none text-maroon">{s.value}</p>
            <p className="mt-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-charcoal/55">{s.label}</p>
            <p className="mt-0.5 truncate text-xs text-charcoal/50">{s.sub}</p>
          </Card>
        ))}
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        {/* Sales chart */}
        <Card className="p-5 xl:col-span-2">
          <div className="flex items-baseline justify-between">
            <h3 className="font-display text-xl font-semibold text-[#33251B]">Sales — last 14 days</h3>
            <span className="text-xs font-semibold text-charcoal/50">৳ revenue / day</span>
          </div>
          {data.chart.every((c) => c.revenue === 0) ? (
            <p className="py-10 text-center text-sm text-charcoal/55">
              এখনো কোনো বিক্রি নেই। প্রথম order তৈরি হলেই chart-এ দেখা যাবে।
            </p>
          ) : (
            <div className="mt-4 flex h-44 items-end gap-1.5" role="img" aria-label="Revenue chart, last 14 days">
              {data.chart.map((c, i) => (
                <div key={i} className="group relative flex flex-1 flex-col items-center justify-end">
                  <span className="mb-1 hidden text-[10px] font-bold text-maroon group-hover:block">{bdt(c.revenue)}</span>
                  <div
                    className="w-full rounded-t-md bg-gradient-to-t from-maroon to-gold transition-all"
                    style={{ height: `${Math.max(3, (c.revenue / maxChart) * 130)}px` }}
                    title={`${c.label} — ${bdt(c.revenue)}`}
                  />
                  <span className="mt-1.5 hidden text-[9px] font-semibold text-charcoal/45 xl:block">{c.label.split(" ")[0]}</span>
                </div>
              ))}
            </div>
          )}

          {/* Top categories */}
          {data.topCategories.length > 0 && (
            <div className="mt-5 border-t border-[#E7DECD] pt-4">
              <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-charcoal/55">Top categories (revenue)</h4>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {data.topCategories.map((c) => (
                  <Badge key={c.name} tone="gold">{c.name} · {bdt(c.revenue)}</Badge>
                ))}
              </div>
            </div>
          )}
        </Card>

        {/* Order status overview */}
        <Card className="p-5">
          <h3 className="font-display text-xl font-semibold text-[#33251B]">Order status</h3>
          {statusEntries.length === 0 ? (
            <p className="mt-3 text-sm text-charcoal/55">কোনো order নেই এখনো।</p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {statusEntries.map(([status, n]) => (
                <li key={status}>
                  <div className="flex items-center justify-between text-sm">
                    <Badge tone={ORDER_TONES[status] || "gray"}>{status}</Badge>
                    <b className="text-[#33251B]">{n}</b>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-beige/70">
                    <div className="h-full rounded-full bg-maroon" style={{ width: `${(n / maxStatus) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}

          {data.bestSellers.length > 0 && (
            <div className="mt-5 border-t border-[#E7DECD] pt-4">
              <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-charcoal/55">Best sellers</h4>
              <ol className="mt-2.5 space-y-1.5">
                {data.bestSellers.map((b, i) => (
                  <li key={b.name} className="flex items-center justify-between text-sm">
                    <span className="min-w-0 truncate"><b className="mr-1.5 text-gold">{i + 1}.</b>{b.name}</span>
                    <span className="shrink-0 font-semibold text-charcoal/60">{b.qty} sold</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </Card>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        {/* Recent orders */}
        <Card className="overflow-hidden xl:col-span-2">
          <div className="flex items-center justify-between px-5 py-4">
            <h3 className="font-display text-xl font-semibold text-[#33251B]">Recent orders</h3>
            <button type="button" onClick={() => go("orders")} className="text-xs font-bold uppercase tracking-[0.14em] text-maroon hover:text-gold">
              সব orders
            </button>
          </div>
          {data.recentOrders.length === 0 ? (
            <p className="px-5 pb-6 text-sm text-charcoal/55">এখনো কোনো order হয়নি। Orders ট্যাবে manual order তৈরি করা যাবে।</p>
          ) : (
            <ul className="divide-y divide-[#E7DECD]">
              {data.recentOrders.map((o) => (
                <li key={o._id} className="flex flex-wrap items-center gap-2 px-5 py-3 text-sm">
                  <b className="text-[#33251B]">{o.orderNo}</b>
                  <span className="text-charcoal/60">{o.customer.name}</span>
                  <span className="text-xs text-charcoal/45">{fmtDay(o.createdAt)}</span>
                  <span className="ml-auto flex items-center gap-2">
                    <Badge tone={ORDER_TONES[o.status] || "gray"}>{o.status}</Badge>
                    <b className="text-maroon">{bdt(o.total)}</b>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Stock alerts + recent customers */}
        <div className="space-y-5">
          <Card className="p-5">
            <h3 className="font-display flex items-center gap-2 text-xl font-semibold text-[#33251B]">
              <AlertTriangle className="h-5 w-5 text-gold" aria-hidden="true" /> Stock alerts
            </h3>
            {data.outOfStockCount === 0 && data.lowStockCount === 0 ? (
              <p className="mt-2 text-sm text-charcoal/55">সব variant-এর stock ঠিক আছে।</p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {data.outOfStock.slice(0, 4).map((s, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <CircleX className="h-4 w-4 shrink-0 text-[#A31621]" aria-hidden="true" />
                    <span className="min-w-0 truncate">{s.name} <span className="text-charcoal/50">({s.variant})</span></span>
                    <Badge tone="red">Out</Badge>
                  </li>
                ))}
                {data.lowStock.slice(0, 4).map((s, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
                    <span className="min-w-0 truncate">{s.name} <span className="text-charcoal/50">({s.variant})</span></span>
                    <Badge tone="amber">{s.stock} left</Badge>
                  </li>
                ))}
              </ul>
            )}
            <button type="button" onClick={() => go("inventory")} className="mt-3 inline-flex items-center gap-1 text-xs font-bold uppercase tracking-[0.14em] text-maroon hover:text-gold">
              <Layers className="h-3.5 w-3.5" aria-hidden="true" /> Inventory খুলুন
            </button>
          </Card>

          <Card className="p-5">
            <h3 className="font-display text-xl font-semibold text-[#33251B]">Recent customers</h3>
            {data.recentCustomers.length === 0 ? (
              <p className="mt-2 text-sm text-charcoal/55">এখনো কোনো customer নেই।</p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {data.recentCustomers.map((c) => (
                  <li key={c._id} className="flex items-center justify-between">
                    <span className="min-w-0 truncate font-semibold text-[#33251B]">{c.name}</span>
                    <span className="shrink-0 text-xs text-charcoal/50">{fmtDay(c.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
