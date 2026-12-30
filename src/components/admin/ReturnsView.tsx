"use client";

import { useEffect, useState } from "react";
import { ArrowLeftRight, Eye, Plus } from "lucide-react";
import { api, fmtDate, type Order, type Paged, type ReturnReq } from "./api";
import {
  Badge, Btn, Card, Empty, Field, IconBtn, Modal, PageHead, Pagination,
  Spinner, Td, Th, inputCls, useToast,
} from "./ui";
import { useLang } from "./lang";

const STATUSES = ["requested", "approved", "rejected", "completed"];

export default function ReturnsView() {
  const { t } = useLang();
  const toast = useToast();
  const [data, setData] = useState<Paged<ReturnReq> | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [statusF, setStatusF] = useState("");
  const [detail, setDetail] = useState<ReturnReq | null>(null);
  const [edit, setEdit] = useState({ status: "", refundStatus: "none", adminNote: "" });
  const [createOpen, setCreateOpen] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [form, setForm] = useState({ orderId: "", type: "return", reason: "", condition: "" });

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "20" });
      if (statusF) params.set("status", statusF);
      setData(await api.get<Paged<ReturnReq>>(`/returns?${params}`));
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "লোড হয়নি", "err");
    } finally { setLoading(false); }
  };

  useEffect(() => { void load(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, statusF]);

  useEffect(() => {
    if (detail) setEdit({ status: detail.status, refundStatus: detail.refundStatus, adminNote: detail.adminNote || "" });
  }, [detail]);

  useEffect(() => {
    if (createOpen && orders.length === 0) {
      api.get<Paged<Order>>("/orders?limit=100").then((d) => setOrders(d.items)).catch(() => {});
    }
  }, [createOpen, orders.length]);

  const saveDetail = async () => {
    if (!detail) return;
    try {
      const updated = await api.put<ReturnReq>(`/returns/${detail._id}`, edit);
      toast.push(updated.exchangeOrderId ? `Exchange order তৈরি হয়েছে (${updated.exchangeOrderId.slice(0, 8)}…)` : "আপডেট হয়েছে");
      setDetail(updated);
      void load();
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "হয়নি", "err");
    }
  };

  const createReq = async () => {
    if (!form.orderId) { toast.push("Order নির্বাচন করুন", "err"); return; }
    try {
      await api.post("/returns", form);
      toast.push("Return request তৈরি হয়েছে");
      setCreateOpen(false);
      setForm({ orderId: "", type: "return", reason: "", condition: "" });
      void load();
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "হয়নি", "err");
    }
  };

  return (
    <div>
      <PageHead
        title={t("returns")}
        sub="Return / exchange / refund request পরিচালনা — exchange approve করলে replacement order স্বয়ংক্রিয় তৈরি হয়।"
        actions={<Btn onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" aria-hidden="true" /> নতুন request</Btn>}
      />

      <div className="mb-4 flex flex-wrap gap-1.5">
        <button type="button" onClick={() => { setStatusF(""); setPage(1); }}
          className={`rounded-full px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.1em] transition ${statusF === "" ? "bg-maroon text-ivory" : "border border-maroon/25 text-maroon hover:border-gold hover:text-gold"}`}>
          All
        </button>
        {STATUSES.map((s) => (
          <button key={s} type="button" onClick={() => { setStatusF(s); setPage(1); }}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.1em] transition ${statusF === s ? "bg-maroon text-ivory" : "border border-maroon/25 text-maroon hover:border-gold hover:text-gold"}`}>
            {s}
          </button>
        ))}
      </div>

      <Card className="overflow-hidden">
        {loading ? <Spinner /> : !data || data.items.length === 0 ? (
          <Empty title="কোনো request নেই" sub="Return / exchange / refund request এলে এখানে দেখা যাবে।" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px]">
              <thead className="border-b border-[#E7DECD] bg-[#FBF8F1]">
                <tr><Th>Order</Th><Th>Type</Th><Th>Customer</Th><Th>Reason</Th><Th>Status</Th><Th>Refund</Th><Th /></tr>
              </thead>
              <tbody className="divide-y divide-[#E7DECD]">
                {data.items.map((r) => (
                  <tr key={r._id} className="transition hover:bg-[#FBF8F1]">
                    <Td>
                      <b className="text-[#33251B]">{r.orderNo}</b>
                      <span className="block text-xs text-charcoal/50">{fmtDate(r.createdAt)}</span>
                    </Td>
                    <Td>
                      <span className="inline-flex items-center gap-1.5">
                        {r.type === "exchange" && <ArrowLeftRight className="h-3.5 w-3.5 text-gold" aria-hidden="true" />}
                        <Badge tone={r.type === "refund" ? "red" : r.type === "exchange" ? "gold" : "blue"}>{r.type}</Badge>
                      </span>
                    </Td>
                    <Td>{r.customerName}<span className="block text-xs text-charcoal/50">{r.customerPhone}</span></Td>
                    <Td><span className="line-clamp-2 max-w-[260px]">{r.reason || "—"}</span></Td>
                    <Td><Badge tone={r.status === "approved" || r.status === "completed" ? "green" : r.status === "rejected" ? "red" : "amber"}>{r.status}</Badge></Td>
                    <Td>{r.refundStatus !== "none" ? <Badge tone={r.refundStatus === "done" ? "green" : "amber"}>{r.refundStatus}</Badge> : <span className="text-charcoal/40">—</span>}</Td>
                    <Td><IconBtn label="View request" onClick={() => setDetail(r)}><Eye className="h-4 w-4" aria-hidden="true" /></IconBtn></Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {data && <Pagination page={data.page} pages={data.pages} total={data.total} onPage={setPage} />}

      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail ? `Request — ${detail.orderNo}` : ""}>
        {detail && (
          <div className="space-y-4">
            <div className="rounded-xl border border-[#E7DECD] bg-white p-4 text-sm">
              <p><b>Customer:</b> {detail.customerName} ({detail.customerPhone})</p>
              <p className="mt-1"><b>Items:</b> {detail.itemSummary}</p>
              <p className="mt-1"><b>Reason:</b> {detail.reason || "—"}</p>
              <p className="mt-1"><b>Condition:</b> {detail.condition || "—"}</p>
              {detail.exchangeOrderId && <p className="mt-1 text-maroon"><b>Exchange order:</b> {detail.exchangeOrderId}</p>}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Status">
                <select className={inputCls} value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}>
                  {STATUSES.map((s) => <option key={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="Refund status">
                <select className={inputCls} value={edit.refundStatus} onChange={(e) => setEdit({ ...edit, refundStatus: e.target.value })}>
                  <option value="none">None</option>
                  <option value="pending">Pending</option>
                  <option value="done">Done</option>
                </select>
              </Field>
            </div>
            <Field label="Admin note"><textarea rows={3} className={inputCls} value={edit.adminNote} onChange={(e) => setEdit({ ...edit, adminNote: e.target.value })} /></Field>
            {detail.type === "exchange" && edit.status === "approved" && !detail.exchangeOrderId && (
              <p className="rounded-lg bg-beige/60 px-3 py-2 text-xs leading-relaxed text-charcoal/70">
                Save করলে মূল order-এর item দিয়ে replacement (exchange) order স্বয়ংক্রিয় তৈরি হবে।
              </p>
            )}
            <div className="flex gap-2">
              <Btn onClick={saveDetail} className="flex-1">সেভ করুন</Btn>
              <Btn variant="outline" onClick={() => setDetail(null)}>বন্ধ করুন</Btn>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="নতুন return request">
        <div className="space-y-3">
          <Field label="Order *">
            <select className={inputCls} value={form.orderId} onChange={(e) => setForm({ ...form, orderId: e.target.value })}>
              <option value="">— Order নির্বাচন করুন —</option>
              {orders.map((o) => <option key={o._id} value={o._id}>{o.orderNo} — {o.customer.name} — ৳{o.total}</option>)}
            </select>
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Type">
              <select className={inputCls} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                <option value="return">Return</option>
                <option value="exchange">Exchange</option>
                <option value="refund">Refund</option>
              </select>
            </Field>
            <Field label="Product condition">
              <input className={inputCls} value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value })} placeholder="Unworn, tags attached" />
            </Field>
          </div>
          <Field label="কারণ"><textarea rows={3} className={inputCls} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Size issue / damaged / wrong item…" /></Field>
          <div className="flex gap-2">
            <Btn onClick={createReq} className="flex-1">তৈরি করুন</Btn>
            <Btn variant="outline" onClick={() => setCreateOpen(false)}>বাতিল</Btn>
          </div>
        </div>
      </Modal>
    </div>
  );
}
