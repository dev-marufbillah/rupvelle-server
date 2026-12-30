"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { api, bdt } from "./api";
import {
  Btn, Card, Empty, PageHead, Spinner, Td, Th, useToast,
} from "./ui";
import { useLang } from "./lang";

const TYPES = [
  { id: "sales", label: "Sales (period)" },
  { id: "revenue", label: "Revenue summary" },
  { id: "profit", label: "Profit & cost" },
  { id: "orders", label: "Orders" },
  { id: "products", label: "Product performance" },
  { id: "categories", label: "Category performance" },
  { id: "customers", label: "Customers" },
  { id: "inventory", label: "Inventory" },
  { id: "coupons", label: "Coupon performance" },
  { id: "returns", label: "Returns" },
];

type Row = Record<string, string | number>;

export default function ReportsView() {
  const { t } = useLang();
  const toast = useToast();
  const [type, setType] = useState("sales");
  const [period, setPeriod] = useState("day");
  const [data, setData] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ type, period });
      setData(await api.get<Record<string, unknown>>(`/reports?${qs}`));
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "লোড হয়নি", "err");
      setData(null);
    } finally { setLoading(false); }
  };

  useEffect(() => { void load(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type, period]);

  const rows = (data?.rows as Row[]) || [];
  const summary = (data?.summary as Record<string, number>) || null;
  const byStatus = (data?.byStatus as Row[]) || [];
  const columns = rows.length ? Object.keys(rows[0]!) : [];
  const csvUrl = `/api/admin/reports?type=${type}&period=${period}&format=csv`;

  return (
    <div>
      <PageHead
        title={t("reports")}
        sub="সব report আসল order/product data থেকে হিসাব করা — CSV export করা যাবে।"
        actions={
          <Btn variant="outline" onClick={() => { const a = document.createElement("a"); a.href = csvUrl; a.download = `rupvelle-report-${type}.csv`; a.click(); }}>
            <Download className="h-4 w-4" aria-hidden="true" /> CSV export
          </Btn>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <select value={type} onChange={(e) => setType(e.target.value)} className="rounded-full border border-[#E7DECD] bg-white px-4 py-2 text-sm font-semibold outline-none focus:border-gold">
          {TYPES.map((tp) => <option key={tp.id} value={tp.id}>{tp.label}</option>)}
        </select>
        {type === "sales" && (
          <select value={period} onChange={(e) => setPeriod(e.target.value)} className="rounded-full border border-[#E7DECD] bg-white px-4 py-2 text-sm font-semibold outline-none focus:border-gold">
            <option value="day">Daily</option>
            <option value="week">Weekly</option>
            <option value="month">Monthly</option>
            <option value="year">Yearly</option>
          </select>
        )}
      </div>

      {loading ? <Spinner label="Report তৈরি হচ্ছে…" /> : (
        <div className="space-y-5">
          {summary && (
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {Object.entries(summary).map(([k, v]) => (
                <Card key={k} className="p-4">
                  <p className="font-display truncate text-2xl font-semibold text-maroon">
                    {k.includes("margin") ? `${v}%` : bdt(Number(v))}
                  </p>
                  <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.14em] text-charcoal/55">
                    {k.replace(/([A-Z])/g, " $1")}
                  </p>
                </Card>
              ))}
            </div>
          )}

          {byStatus.length > 0 && (
            <Card className="overflow-hidden">
              <h3 className="px-5 py-4 font-display text-lg font-semibold text-[#33251B]">Orders by status</h3>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[420px]">
                  <thead className="border-y border-[#E7DECD] bg-[#FBF8F1]">
                    <tr><Th>Status</Th><Th>Orders</Th><Th>Value</Th></tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7DECD]">
                    {byStatus.map((r, i) => (
                      <tr key={i}><Td>{String(r.status)}</Td><Td>{r.count}</Td><Td><b className="text-maroon">{bdt(Number(r.value))}</b></Td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {rows.length > 0 ? (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px]">
                  <thead className="border-b border-[#E7DECD] bg-[#FBF8F1]">
                    <tr>{columns.map((c) => <Th key={c}>{c}</Th>)}</tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7DECD]">
                    {rows.map((r, i) => (
                      <tr key={i} className="transition hover:bg-[#FBF8F1]">
                        {columns.map((c) => {
                          const v = r[c];
                          const isMoney = /revenue|value|profit|cost|spent|price/i.test(c);
                          return (
                            <Td key={c}>
                              {isMoney && typeof v === "number" ? <b className="text-maroon">{bdt(v)}</b> : String(v)}
                            </Td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          ) : !summary && byStatus.length === 0 ? (
            <Card><Empty title="ডেটা নেই" sub="এই report-এর জন্য এখনো যথেষ্ট data হয়নি।" /></Card>
          ) : null}
        </div>
      )}
    </div>
  );
}
