"use client";

import { useEffect, useState } from "react";
import { Boxes, SlidersHorizontal } from "lucide-react";
import { api, bdt, fmtDate, type Paged } from "./api";
import {
  Badge, Btn, Card, Empty, Field, IconBtn, Modal, PageHead, Pagination,
  Spinner, Td, Th, inputCls, useToast,
} from "./ui";
import { useLang } from "./lang";
import { Pencil } from "lucide-react";

interface Row {
  productId: string; name: string; sku: string; variantIndex: number;
  label: string; size: string; color: string; fabric: string;
  stock: number; threshold: number; status: "out" | "low" | "ok";
  costPrice: number; price: number;
}

interface InvLog {
  _id: string; productName: string; variantLabel: string; delta: number;
  before: number; after: number; reason: string; by: string; createdAt: string;
}

interface InvResponse extends Paged<Row> {
  summary: { totalStock: number; stockValue: number; lowCount: number; outCount: number; variants: number };
  history: InvLog[];
}

export default function InventoryView() {
  const { t } = useLang();
  const toast = useToast();
  const [data, setData] = useState<InvResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "low" | "out" | "ok">("all");
  const [adjustRow, setAdjustRow] = useState<Row | null>(null);
  const [delta, setDelta] = useState("");
  const [reason, setReason] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "30" });
      if (q) params.set("q", q);
      if (filter !== "all") params.set("stockStatus", filter);
      setData(await api.get<InvResponse>(`/inventory?${params}`));
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "লোড হয়নি", "err");
    } finally { setLoading(false); }
  };

  useEffect(() => { void load(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, filter]);

  const submitAdjust = async () => {
    if (!adjustRow) return;
    const d = Math.round(Number(delta) || 0);
    if (!d) { toast.push("পরিমাণ দিন (+/-)", "err"); return; }
    try {
      await api.post("/inventory", { productId: adjustRow.productId, variantIndex: adjustRow.variantIndex, delta: d, reason: reason || "Manual adjustment" });
      toast.push("Stock আপডেট হয়েছে");
      setAdjustRow(null); setDelta(""); setReason("");
      void load();
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "হয়নি", "err");
    }
  };

  const chips: { id: typeof filter; label: string }[] = [
    { id: "all", label: "সব" },
    { id: "low", label: "Low stock" },
    { id: "out", label: "Out of stock" },
    { id: "ok", label: "In stock" },
  ];

  return (
    <div>
      <PageHead title={t("inventory")} sub="Variant অনুযায়ী আসল stock — order তৈরি/বাতিলে স্বয়ংক্রিয় বদলায়, এখান থেকে manual adjustment করা যায়।" />

      {data && (
        <div className="mb-5 grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Card className="p-4">
            <Boxes className="h-5 w-5 text-gold" aria-hidden="true" />
            <p className="font-display mt-2 text-3xl font-semibold text-maroon">{data.summary.totalStock.toLocaleString("en-IN")}</p>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-charcoal/55">Total units</p>
          </Card>
          <Card className="p-4">
            <p className="font-display mt-7 text-3xl font-semibold text-maroon">{bdt(data.summary.stockValue)}</p>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-charcoal/55">Stock value (cost)</p>
          </Card>
          <Card className="p-4">
            <span className="inline-block rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-amber-800">Low</span>
            <p className="font-display mt-2 text-3xl font-semibold text-maroon">{data.summary.lowCount}</p>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-charcoal/55">Low variants — threshold অনুযায়ী</p>
          </Card>
          <Card className="p-4">
            <span className="inline-block rounded-full bg-red-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.1em] text-red-800">Out</span>
            <p className="font-display mt-2 text-3xl font-semibold text-maroon">{data.summary.outCount}</p>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-charcoal/55">Out-of-stock variants</p>
          </Card>
        </div>
      )}

      <div className="mb-4 flex flex-wrap gap-2">
        {chips.map((c) => (
          <button key={c.id} type="button" onClick={() => { setFilter(c.id); setPage(1); }}
            className={`rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-[0.12em] transition ${filter === c.id ? "bg-maroon text-ivory" : "border border-maroon/25 text-maroon hover:border-gold hover:text-gold"}`}>
            {c.label}
          </button>
        ))}
        <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { setPage(1); void load(); } }}
          placeholder="Product / SKU খুঁজুন…" className={`${inputCls} max-w-xs rounded-full`} />
        <Btn variant="outline" onClick={() => { setPage(1); void load(); }}>খুঁজুন</Btn>
      </div>

      <Card className="overflow-hidden">
        {loading || !data ? <Spinner label="Inventory লোড হচ্ছে…" /> : data.items.length === 0 ? (
          <Empty title="কিছু পাওয়া যায়নি" sub="এই filter-এ কোনো variant নেই।" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px]">
              <thead className="border-b border-[#E7DECD] bg-[#FBF8F1]">
                <tr><Th>Product</Th><Th>Variant</Th><Th>SKU</Th><Th>Stock</Th><Th>Cost × Stock</Th><Th>Price</Th><Th>Status</Th><Th /></tr>
              </thead>
              <tbody className="divide-y divide-[#E7DECD]">
                {data.items.map((r) => (
                  <tr key={r.productId + r.variantIndex} className="transition hover:bg-[#FBF8F1]">
                    <Td><b className="text-[#33251B]">{r.name}</b></Td>
                    <Td>{r.label}</Td>
                    <Td><span className="text-xs text-charcoal/55">{r.sku || "—"}</span></Td>
                    <Td><b className={r.status === "out" ? "text-[#A31621]" : r.status === "low" ? "text-amber-700" : "text-charcoal"}>{r.stock}</b></Td>
                    <Td>{bdt(r.stock * r.costPrice)}</Td>
                    <Td>{bdt(r.price)}</Td>
                    <Td>{r.status === "out" ? <Badge tone="red">Out</Badge> : r.status === "low" ? <Badge tone="amber">Low ≤ {r.threshold}</Badge> : <Badge tone="green">Ok</Badge>}</Td>
                    <Td><IconBtn label={`Adjust ${r.name}`} onClick={() => setAdjustRow(r)}><Pencil className="h-4 w-4" aria-hidden="true" /></IconBtn></Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {data && <Pagination page={data.page} pages={data.pages} total={data.total} onPage={setPage} />}

      {data && data.history.length > 0 && (
        <Card className="mt-5 p-5">
          <h3 className="font-display text-xl font-semibold text-[#33251B]">recent Stock history</h3>
          <ul className="mt-3 divide-y divide-[#E7DECD]">
            {data.history.map((h) => (
              <li key={h._id} className="flex flex-wrap items-center gap-2 py-2.5 text-sm">
                <Badge tone={h.delta >= 0 ? "green" : "red"}>{h.delta > 0 ? "+" : ""}{h.delta}</Badge>
                <span className="font-semibold text-[#33251B]">{h.productName}</span>
                <span className="text-charcoal/55">{h.variantLabel}</span>
                <span className="text-charcoal/50">{h.before} → {h.after}</span>
                <span className="text-charcoal/50">· {h.reason}</span>
                <span className="ml-auto text-xs text-charcoal/45">{fmtDate(h.createdAt)} · {h.by}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Modal open={!!adjustRow} onClose={() => setAdjustRow(null)} title="Stock adjustment">
        {adjustRow && (
          <div className="space-y-3">
            <p className="text-sm text-charcoal/70">
              <b className="text-[#33251B]">{adjustRow.name}</b> — {adjustRow.label} · বর্তমান stock <b>{adjustRow.stock}</b>
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="পরিবর্তন (+ যোগ / − কম)"><input type="number" className={inputCls} value={delta} onChange={(e) => setDelta(e.target.value)} placeholder="+10 অথবা -5" /></Field>
              <Field label="কারণ"><input className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Purchase / Damage / Correction" /></Field>
            </div>
            <p className="flex items-center gap-1.5 text-xs text-charcoal/50"><SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" /> নতুন stock: <b>{adjustRow.stock + (Math.round(Number(delta) || 0))}</b> (নেগেটিভ হলে সেভ হবে না)</p>
            <div className="flex gap-2">
              <Btn onClick={submitAdjust} className="flex-1">Apply</Btn>
              <Btn variant="outline" onClick={() => setAdjustRow(null)}>বাতিল</Btn>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
