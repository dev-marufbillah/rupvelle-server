"use client";

import { useEffect, useState } from "react";
import { Ban, Download, Eye } from "lucide-react";
import {
  api, bdt, downloadCsv, fmtDate, type CustomerRow, type Order, type Paged,
} from "./api";
import {
  Badge, Btn, Card, Empty, IconBtn, Modal, ORDER_TONES, PageHead,
  Pagination, Spinner, Td, Th, inputCls, useToast,
} from "./ui";
import { useLang } from "./lang";

interface Detail extends CustomerRow { orders: Order[] }

export default function CustomersView() {
  const { t } = useLang();
  const toast = useToast();
  const [items, setItems] = useState<CustomerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState("");
  const [vipOnly, setVipOnly] = useState(false);
  const [blockedOnly, setBlockedOnly] = useState(false);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [notesDraft, setNotesDraft] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "20", sort: "spent", dir: "desc" });
      if (q) params.set("q", q);
      if (vipOnly) params.set("vip", "true");
      if (blockedOnly) params.set("blocked", "true");
      const d = await api.get<Paged<CustomerRow>>(`/customers?${params}`);
      setItems(d.items); setTotal(d.total); setPages(d.pages);
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "লোড হয়নি", "err");
    } finally { setLoading(false); }
  };

  useEffect(() => { void load(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, vipOnly, blockedOnly]);

  const openDetail = async (id: string) => {
    try {
      const d = await api.get<Detail>(`/customers/${id}`);
      setDetail(d);
      setNotesDraft(d.notes || "");
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "লোড হয়নি", "err");
    }
  };

  const saveDetail = async (patch: Record<string, unknown>, msg: string) => {
    if (!detail) return;
    try {
      const updated = await api.put<CustomerRow>(`/customers/${detail._id}`, patch);
      toast.push(msg);
      setDetail((d) => (d ? { ...d, ...updated } : d));
      void load();
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "হয়নি", "err");
    }
  };

  return (
    <div>
      <PageHead
        title={t("customers")}
        sub="Order থেকে তৈরি আসল customer record — মোট খরচ ৳10,000+ হলে VIP।"
        actions={
          <Btn variant="outline" onClick={() => downloadCsv("/api/admin/customers/export", "rupvelle-customers.csv")}>
            <Download className="h-4 w-4" aria-hidden="true" /> Export CSV
          </Btn>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input
          value={q} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { setPage(1); void load(); } }}
          placeholder="নাম, phone, email খুঁজুন…"
          className={`${inputCls} max-w-xs rounded-full`}
        />
        <Btn variant="outline" onClick={() => { setPage(1); void load(); }}>খুঁজুন</Btn>
        <button type="button" onClick={() => { setVipOnly(!vipOnly); setPage(1); }}
          className={`rounded-full px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] transition ${vipOnly ? "bg-gold text-maroon" : "border border-maroon/25 text-maroon hover:border-gold hover:text-gold"}`}>
          VIP only
        </button>
        <button type="button" onClick={() => { setBlockedOnly(!blockedOnly); setPage(1); }}
          className={`rounded-full px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] transition ${blockedOnly ? "bg-[#A31621] text-white" : "border border-maroon/25 text-maroon hover:border-gold hover:text-gold"}`}>
          Blocked
        </button>
      </div>

      <Card className="overflow-hidden">
        {loading ? <Spinner label="Customers লোড হচ্ছে…" /> : items.length === 0 ? (
          <Empty title="কোনো customer নেই" sub="Order তৈরি হলেই customer record এখানে আসবে।" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px]">
              <thead className="border-b border-[#E7DECD] bg-[#FBF8F1]">
                <tr><Th>Customer</Th><Th>Phone</Th><Th>Orders</Th><Th>Total spent</Th><Th>Status</Th><Th /></tr>
              </thead>
              <tbody className="divide-y divide-[#E7DECD]">
                {items.map((c) => (
                  <tr key={c._id} className="transition hover:bg-[#FBF8F1]">
                    <Td>
                      <span className="font-bold text-[#33251B]">{c.name}</span>
                      {c.vip && <Badge tone="gold" >VIP</Badge>}
                      <span className="block text-xs text-charcoal/50">{c.email || "—"}</span>
                    </Td>
                    <Td>{c.phone}</Td>
                    <Td>{c.orderCount}</Td>
                    <Td><b className="text-maroon">{bdt(c.totalSpent)}</b></Td>
                    <Td>{c.blocked ? <Badge tone="red">Blocked</Badge> : <Badge tone="green">Active</Badge>}</Td>
                    <Td><IconBtn label={`View ${c.name}`} onClick={() => void openDetail(c._id)}><Eye className="h-4 w-4" aria-hidden="true" /></IconBtn></Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Pagination page={page} pages={pages} total={total} onPage={setPage} />

      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail ? detail.name : ""} wide>
        {detail && (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[#E7DECD] bg-white p-4 text-center">
                <p className="font-display text-2xl font-semibold text-maroon">{detail.orderCount}</p>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-charcoal/55">Orders</p>
              </div>
              <div className="rounded-xl border border-[#E7DECD] bg-white p-4 text-center">
                <p className="font-display text-2xl font-semibold text-maroon">{bdt(detail.totalSpent)}</p>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-charcoal/55">Total spent</p>
              </div>
              <div className="rounded-xl border border-[#E7DECD] bg-white p-4 text-center">
                <p className="font-display text-2xl font-semibold text-maroon">{fmtDate(detail.createdAt).split(",")[0]}</p>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-charcoal/55">Customer since</p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-[#E7DECD] bg-white p-4">
                <h4 className="text-[11px] font-bold uppercase tracking-[0.14em] text-charcoal/55">Contact</h4>
                <p className="mt-1.5 text-sm">{detail.phone}</p>
                <p className="text-sm text-charcoal/60">{detail.email || "—"}</p>
                {detail.addresses.length > 0 && (
                  <>
                    <h4 className="mt-3 text-[11px] font-bold uppercase tracking-[0.14em] text-charcoal/55">Addresses</h4>
                    {detail.addresses.map((a, i) => (
                      <p key={i} className="mt-1 text-sm text-charcoal/65">{a.address}, {a.city}</p>
                    ))}
                  </>
                )}
              </div>
              <div className="rounded-xl border border-[#E7DECD] bg-white p-4">
                <h4 className="text-[11px] font-bold uppercase tracking-[0.14em] text-charcoal/55">Admin notes</h4>
                <textarea rows={3} className={`${inputCls} mt-2`} value={notesDraft} onChange={(e) => setNotesDraft(e.target.value)} placeholder="Customer সম্পর্কে নোট…" />
                <div className="mt-3 flex flex-wrap gap-2">
                  <Btn onClick={() => void saveDetail({ notes: notesDraft }, "নোট সেভ হয়েছে")}>নোট সেভ</Btn>
                  <Btn variant={detail.blocked ? "outline" : "danger"} onClick={() => void saveDetail({ blocked: !detail.blocked }, detail.blocked ? "Customer unblock হয়েছে" : "Customer block হয়েছে")}>
                    <Ban className="h-3.5 w-3.5" aria-hidden="true" /> {detail.blocked ? "Unblock" : "Block"}
                  </Btn>
                </div>
              </div>
            </div>

            <div>
              <h4 className="text-[11px] font-bold uppercase tracking-[0.14em] text-charcoal/55">Order history</h4>
              {detail.orders.length === 0 ? (
                <p className="mt-2 text-sm text-charcoal/55">কোনো order নেই।</p>
              ) : (
                <ul className="mt-2 divide-y divide-[#E7DECD] rounded-xl border border-[#E7DECD] bg-white">
                  {detail.orders.map((o) => (
                    <li key={o._id} className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-sm">
                      <b>{o.orderNo}</b>
                      <span className="text-xs text-charcoal/50">{fmtDate(o.createdAt)}</span>
                      <span className="ml-auto flex items-center gap-2">
                        <Badge tone={ORDER_TONES[o.status] || "gray"}>{o.status}</Badge>
                        <b className="text-maroon">{bdt(o.total)}</b>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
