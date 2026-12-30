"use client";

import { useEffect, useMemo, useState } from "react";
import { Eye, Plus, Printer, Trash2 } from "lucide-react";
import {
  api, bdt, fmtDate, type Order, type Paged, type Product,
} from "./api";
import {
  Badge, Btn, Card, Empty, Field, IconBtn, Modal, ORDER_TONES, PageHead,
  Pagination, Spinner, Td, Th, inputCls, useToast,
} from "./ui";
import { useLang } from "./lang";

const STATUSES = ["Pending", "Processing", "Packed", "Shipped", "Delivered", "Cancelled", "Returned", "Refunded"];
const PAYMENTS = ["Paid", "Unpaid", "Failed", "Refunded"];

interface DraftItem { productId: string; variantIndex: number; qty: number }

function printInvoice(o: Order) {
  const rows = o.items.map(
    (i) => `<tr><td>${i.name}<br><small>${i.size} / ${i.color}</small></td><td>${i.qty}</td><td>${i.price}</td><td>${i.price * i.qty}</td></tr>`,
  ).join("");
  const w = window.open("", "_blank", "width=800,height=900");
  if (!w) return;
  w.document.write(`<!doctype html><html><head><title>Invoice ${o.orderNo}</title>
    <style>body{font-family:Georgia,serif;padding:40px;color:#222}
    h1{letter-spacing:.3em;font-size:22px} table{width:100%;border-collapse:collapse;margin-top:16px}
    th,td{border-bottom:1px solid #ddd;padding:8px;text-align:left;font-size:13px}
    .r{text-align:right}.total{font-weight:bold;border-top:2px solid #222}</style></head>
    <body><h1>RUPVELLE</h1><p>Wear Your Grace · Dhaka, Bangladesh</p>
    <h2>Invoice ${o.orderNo}</h2>
    <p><b>Customer:</b> ${o.customer.name} (${o.customer.phone})<br>
    <b>Address:</b> ${o.shippingAddress.address}, ${o.shippingAddress.city}<br>
    <b>Date:</b> ${new Date(o.createdAt).toLocaleString("en-GB")}<br>
    <b>Status:</b> ${o.status} · <b>Payment:</b> ${o.paymentStatus} (${o.paymentMethod})</p>
    <table><tr><th>Item</th><th>Qty</th><th>Price</th><th class="r">Amount</th></tr>${rows}
    <tr><td colspan="3" class="r">Subtotal</td><td class="r">${o.subtotal}</td></tr>
    ${o.discount ? `<tr><td colspan="3" class="r">Discount${o.couponCode ? " (" + o.couponCode + ")" : ""}</td><td class="r">-${o.discount}</td></tr>` : ""}
    <tr><td colspan="3" class="r">Delivery</td><td class="r">${o.shippingCharge}</td></tr>
    <tr class="total"><td colspan="3" class="r">Total (BDT)</td><td class="r">${o.total}</td></tr></table>
    <p style="margin-top:24px;font-size:12px">Thank you for shopping with RUPVELLE.</p>
    <script>window.onload=()=>window.print()<\/script></body></html>`);
  w.document.close();
}

export default function OrdersView() {
  const { t } = useLang();
  const toast = useToast();
  const [items, setItems] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState("");
  const [statusF, setStatusF] = useState("");
  const [payF, setPayF] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkStatus, setBulkStatus] = useState("Processing");
  const [detail, setDetail] = useState<Order | null>(null);
  const [edit, setEdit] = useState({ status: "", statusNote: "", paymentStatus: "", trackingNumber: "", courier: "", notes: "" });

  const [createOpen, setCreateOpen] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [cust, setCust] = useState({ name: "", email: "", phone: "" });
  const [addr, setAddr] = useState({ name: "", phone: "", address: "", city: "", zone: "outside" });
  const [draftItems, setDraftItems] = useState<DraftItem[]>([{ productId: "", variantIndex: 0, qty: 1 }]);
  const [couponCode, setCouponCode] = useState("");
  const [payMethod, setPayMethod] = useState("cod");
  const [creating, setCreating] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "20", sort: "createdAt", dir: "desc" });
      if (q) params.set("q", q);
      if (statusF) params.set("status", statusF);
      if (payF) params.set("paymentStatus", payF);
      const d = await api.get<Paged<Order>>(`/orders?${params}`);
      setItems(d.items); setTotal(d.total); setPages(d.pages);
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "লোড হয়নি", "err");
    } finally { setLoading(false); }
  };

  useEffect(() => { void load(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, statusF, payF]);

  useEffect(() => {
    if (createOpen && products.length === 0) {
      api.get<Paged<Product>>("/products?status=published&limit=200")
        .then((d) => setProducts(d.items))
        .catch(() => {});
    }
  }, [createOpen, products.length]);

  useEffect(() => {
    if (detail) {
      setEdit({
        status: detail.status, statusNote: "", paymentStatus: detail.paymentStatus,
        trackingNumber: detail.trackingNumber, courier: detail.courier, notes: detail.notes,
      });
    }
  }, [detail]);

  const estTotal = useMemo(() => {
    let sum = 0;
    for (const it of draftItems) {
      const p = products.find((x) => x._id === it.productId);
      const v = p?.variants[it.variantIndex];
      if (p && v) sum += (p.salePrice + (v.priceDelta || 0)) * it.qty;
    }
    return sum;
  }, [draftItems, products]);

  const mutate = async (fn: () => Promise<unknown>, msg: string) => {
    try { await fn(); toast.push(msg); void load(); }
    catch (e) { toast.push(e instanceof Error ? e.message : "হয়নি", "err"); }
  };

  const saveDetail = () =>
    mutate(async () => {
      const updated = await api.put<Order>(`/orders/${detail!._id}`, {
        status: edit.status, statusNote: edit.statusNote,
        paymentStatus: edit.paymentStatus,
        trackingNumber: edit.trackingNumber, courier: edit.courier, notes: edit.notes,
      });
      setDetail(updated);
    }, "Order আপডেট হয়েছে");

  const bulkApply = () =>
    mutate(async () => {
      const r = await api.post<{ updated: number }>("/orders/bulk", { ids: [...selected], status: bulkStatus });
      toast.push(`${r.updated}টি order ${bulkStatus} করা হয়েছে`);
      setSelected(new Set());
    }, "Bulk update হয়েছে");

  const createOrder = async () => {
    const cleanItems = draftItems.filter((i) => i.productId);
    if (!cust.name.trim() || !cust.phone.trim()) { toast.push("Customer name ও phone দিন", "err"); return; }
    if (!cleanItems.length) { toast.push("কমপক্ষে একটি item যোগ করুন", "err"); return; }
    setCreating(true);
    try {
      const order = await api.post<Order>("/orders", {
        customer: cust,
        shippingAddress: { ...addr, name: addr.name || cust.name, phone: addr.phone || cust.phone },
        items: cleanItems,
        couponCode: couponCode || undefined,
        paymentMethod: payMethod,
      });
      toast.push(`Order ${order.orderNo} তৈরি হয়েছে`);
      setCreateOpen(false);
      setCust({ name: "", email: "", phone: "" });
      setAddr({ name: "", phone: "", address: "", city: "", zone: "outside" });
      setDraftItems([{ productId: "", variantIndex: 0, qty: 1 }]);
      setCouponCode("");
      void load();
      setDetail(order);
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "Order হয়নি", "err");
    } finally { setCreating(false); }
  };

  const toggleSel = (id: string) =>
    setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <div>
      <PageHead
        title={t("orders")}
        sub="সব order, status, payment, tracking — এক জায়গায়। Manual order তৈরি করলে দাম ও stock server যাচাই করে।"
        actions={<Btn onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" aria-hidden="true" /> Manual order</Btn>}
      />

      {/* Status filter chips */}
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

      <div className="mb-4 flex flex-wrap gap-2">
        <input
          value={q} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { setPage(1); void load(); } }}
          placeholder="Order no, নাম, phone খুঁজুন…"
          className={`${inputCls} max-w-xs rounded-full`}
        />
        <select value={payF} onChange={(e) => { setPayF(e.target.value); setPage(1); }} className="rounded-full border border-[#E7DECD] bg-white px-4 py-2 text-sm outline-none focus:border-gold">
          <option value="">সব payment</option>
          {PAYMENTS.map((p) => <option key={p}>{p}</option>)}
        </select>
        <Btn variant="outline" onClick={() => { setPage(1); void load(); }}>খুঁজুন</Btn>
      </div>

      {selected.size > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl bg-maroon px-4 py-3 text-ivory">
          <span className="text-xs font-bold uppercase tracking-[0.14em]">{selected.size} selected</span>
          <select value={bulkStatus} onChange={(e) => setBulkStatus(e.target.value)} className="rounded-full border border-ivory/30 bg-transparent px-3 py-1.5 text-xs font-bold uppercase tracking-[0.1em] outline-none [&>option]:text-charcoal">
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
          <Btn variant="gold" onClick={bulkApply}>Apply status</Btn>
        </div>
      )}

      <Card className="overflow-hidden">
        {loading ? <Spinner label="Orders লোড হচ্ছে…" /> : items.length === 0 ? (
          <Empty title="কোনো order নেই" sub="এই filter-এ কোনো order পাওয়া যায়নি। Manual order তৈরি করতে উপরের বাটন ব্যবহার করুন।" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px]">
              <thead className="border-b border-[#E7DECD] bg-[#FBF8F1]">
                <tr>
                  <Th className="w-10"><span className="sr-only">Select</span></Th>
                  <Th>Order</Th><Th>Customer</Th><Th>Items</Th><Th>Total</Th><Th>Payment</Th><Th>Status</Th><Th>Source</Th><Th />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7DECD]">
                {items.map((o) => (
                  <tr key={o._id} className="transition hover:bg-[#FBF8F1]">
                    <Td><input type="checkbox" checked={selected.has(o._id)} onChange={() => toggleSel(o._id)} aria-label={`Select ${o.orderNo}`} className="h-4 w-4 accent-[#7A1E2B]" /></Td>
                    <Td>
                      <b className="text-[#33251B]">{o.orderNo}</b>
                      <span className="block text-xs text-charcoal/50">{fmtDate(o.createdAt)}</span>
                    </Td>
                    <Td>
                      <span className="font-semibold text-charcoal/85">{o.customer.name}</span>
                      <span className="block text-xs text-charcoal/50">{o.customer.phone}</span>
                    </Td>
                    <Td>{o.items.reduce((s, i) => s + i.qty, 0)}</Td>
                    <Td><b className="text-maroon">{bdt(o.total)}</b></Td>
                    <Td><Badge tone={o.paymentStatus === "Paid" ? "green" : o.paymentStatus === "Refunded" || o.paymentStatus === "Failed" ? "red" : "amber"}>{o.paymentStatus}</Badge></Td>
                    <Td><Badge tone={ORDER_TONES[o.status] || "gray"}>{o.status}</Badge></Td>
                    <Td><span className="text-xs uppercase tracking-wide text-charcoal/50">{o.source}</span></Td>
                    <Td>
                      <IconBtn label={`View ${o.orderNo}`} onClick={() => setDetail(o)}><Eye className="h-4 w-4" aria-hidden="true" /></IconBtn>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Pagination page={page} pages={pages} total={total} onPage={setPage} />

      {/* Detail modal */}
      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail ? `Order ${detail.orderNo}` : ""} wide>
        {detail && (
          <div className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-[#E7DECD] bg-white p-4">
                <h4 className="text-[11px] font-bold uppercase tracking-[0.14em] text-charcoal/55">Customer</h4>
                <p className="mt-1.5 font-bold text-[#33251B]">{detail.customer.name}</p>
                <p className="text-sm text-charcoal/65">{detail.customer.phone}{detail.customer.email ? " · " + detail.customer.email : ""}</p>
                <p className="mt-2 text-sm text-charcoal/65">
                  {detail.shippingAddress.address}<br />{detail.shippingAddress.city} ({detail.shippingAddress.zone === "inside" ? "Inside Dhaka" : "Outside Dhaka"})
                </p>
              </div>
              <div className="rounded-xl border border-[#E7DECD] bg-white p-4">
                <h4 className="text-[11px] font-bold uppercase tracking-[0.14em] text-charcoal/55">Payment</h4>
                <p className="mt-1.5 text-sm text-charcoal/70">Method: <b className="uppercase">{detail.paymentMethod}</b>{detail.couponCode ? <> · Coupon: <b>{detail.couponCode}</b></> : null}</p>
                <Field label="Payment status" className="mt-2.5">
                  <select className={inputCls} value={edit.paymentStatus} onChange={(e) => setEdit({ ...edit, paymentStatus: e.target.value })}>
                    {PAYMENTS.map((p) => <option key={p}>{p}</option>)}
                  </select>
                </Field>
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-[#E7DECD] bg-white">
              <table className="w-full">
                <thead className="border-b border-[#E7DECD] bg-[#FBF8F1]">
                  <tr><Th>Item</Th><Th>Qty</Th><Th>Price</Th><Th className="text-right">Amount</Th></tr>
                </thead>
                <tbody className="divide-y divide-[#E7DECD]">
                  {detail.items.map((i, idx) => (
                    <tr key={idx}>
                      <Td>{i.name}<span className="block text-xs text-charcoal/50">{i.size} / {i.color}</span></Td>
                      <Td>{i.qty}</Td>
                      <Td>{bdt(i.price)}</Td>
                      <Td className="text-right font-semibold">{bdt(i.price * i.qty)}</Td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="space-y-1 border-t border-[#E7DECD] bg-[#FBF8F1] px-4 py-3 text-sm">
                <p className="flex justify-between"><span className="text-charcoal/60">Subtotal</span><span>{bdt(detail.subtotal)}</span></p>
                {detail.discount > 0 && <p className="flex justify-between text-[#A31621]"><span>Discount</span><span>−{bdt(detail.discount)}</span></p>}
                <p className="flex justify-between"><span className="text-charcoal/60">Delivery</span><span>{bdt(detail.shippingCharge)}</span></p>
                <p className="flex justify-between border-t border-[#E7DECD] pt-1.5 text-base font-bold text-maroon"><span>Total</span><span>{bdt(detail.total)}</span></p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Order status">
                <select className={inputCls} value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}>
                  {STATUSES.map((s) => <option key={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="Courier">
                <input className={inputCls} value={edit.courier} onChange={(e) => setEdit({ ...edit, courier: e.target.value })} placeholder="Pathao / Steadfast…" />
              </Field>
              <Field label="Tracking number">
                <input className={inputCls} value={edit.trackingNumber} onChange={(e) => setEdit({ ...edit, trackingNumber: e.target.value })} />
              </Field>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Status note (timeline-এ যাবে)"><input className={inputCls} value={edit.statusNote} onChange={(e) => setEdit({ ...edit, statusNote: e.target.value })} /></Field>
              <Field label="Internal notes"><input className={inputCls} value={edit.notes} onChange={(e) => setEdit({ ...edit, notes: e.target.value })} /></Field>
            </div>

            <div className="flex flex-wrap gap-2">
              <Btn onClick={saveDetail}>সেভ করুন</Btn>
              <Btn variant="outline" onClick={() => printInvoice(detail)}><Printer className="h-4 w-4" aria-hidden="true" /> Invoice print</Btn>
            </div>

            <div>
              <h4 className="text-[11px] font-bold uppercase tracking-[0.14em] text-charcoal/55">Timeline</h4>
              <ol className="mt-2 space-y-2 border-l-2 border-gold/40 pl-4">
                {[...detail.statusHistory].reverse().map((h, i) => (
                  <li key={i} className="relative text-sm">
                    <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-gold" aria-hidden="true" />
                    <b className="text-[#33251B]">{h.status}</b>{" "}
                    <span className="text-xs text-charcoal/50">{fmtDate(h.at)} · {h.by}</span>
                    {h.note && <span className="block text-charcoal/60">{h.note}</span>}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        )}
      </Modal>

      {/* Manual create modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Manual order তৈরি করুন" wide>
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="গ্রাহকের নাম *"><input className={inputCls} value={cust.name} onChange={(e) => setCust({ ...cust, name: e.target.value })} /></Field>
            <Field label="Phone *"><input className={inputCls} value={cust.phone} onChange={(e) => setCust({ ...cust, phone: e.target.value })} placeholder="01…" /></Field>
            <Field label="Email"><input className={inputCls} value={cust.email} onChange={(e) => setCust({ ...cust, email: e.target.value })} /></Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="ঠিকানা"><input className={inputCls} value={addr.address} onChange={(e) => setAddr({ ...addr, address: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="শহর"><input className={inputCls} value={addr.city} onChange={(e) => setAddr({ ...addr, city: e.target.value })} /></Field>
              <Field label="Zone">
                <select className={inputCls} value={addr.zone} onChange={(e) => setAddr({ ...addr, zone: e.target.value })}>
                  <option value="inside">Inside Dhaka</option>
                  <option value="outside">Outside Dhaka</option>
                </select>
              </Field>
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-charcoal/60">Items</h4>
              <Btn variant="outline" onClick={() => setDraftItems([...draftItems, { productId: "", variantIndex: 0, qty: 1 }])}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Item
              </Btn>
            </div>
            <div className="space-y-2">
              {draftItems.map((it, i) => {
                const p = products.find((x) => x._id === it.productId);
                return (
                  <div key={i} className="grid grid-cols-[1fr_auto] items-end gap-2 rounded-xl border border-[#E7DECD] bg-white p-2.5 sm:grid-cols-[1.6fr_1fr_70px_auto]">
                    <Field label="Product">
                      <select className={inputCls} value={it.productId} onChange={(e) => setDraftItems(draftItems.map((x, j) => j === i ? { ...x, productId: e.target.value, variantIndex: 0 } : x))}>
                        <option value="">— নির্বাচন করুন —</option>
                        {products.map((x) => <option key={x._id} value={x._id}>{x.name} — {bdt(x.salePrice)}</option>)}
                      </select>
                    </Field>
                    <Field label="Variant">
                      <select className={inputCls} value={it.variantIndex} disabled={!p} onChange={(e) => setDraftItems(draftItems.map((x, j) => j === i ? { ...x, variantIndex: Number(e.target.value) } : x))}>
                        {(p?.variants || []).map((v, vi) => (
                          <option key={vi} value={vi}>{v.size} / {v.color || "—"} (stock {v.stock})</option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Qty">
                      <input type="number" min={1} className={inputCls} value={it.qty} onChange={(e) => setDraftItems(draftItems.map((x, j) => j === i ? { ...x, qty: Math.max(1, Number(e.target.value) || 1) } : x))} />
                    </Field>
                    <IconBtn label="Remove item" danger disabled={draftItems.length <= 1} onClick={() => setDraftItems(draftItems.filter((_, j) => j !== i))}>
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </IconBtn>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Coupon code (optional)"><input className={inputCls} value={couponCode} onChange={(e) => setCouponCode(e.target.value)} placeholder="EID10" /></Field>
            <Field label="Payment method">
              <select className={inputCls} value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                <option value="cod">Cash on Delivery</option>
                <option value="bkash">bKash (manual ref)</option>
                <option value="nagad">Nagad (manual ref)</option>
              </select>
            </Field>
            <div className="flex items-end justify-between rounded-xl bg-beige/50 px-4 py-2.5">
              <span className="text-xs font-bold uppercase tracking-[0.12em] text-charcoal/55">Subtotal (est.)</span>
              <b className="text-maroon">{bdt(estTotal)}</b>
            </div>
          </div>
          <p className="text-xs text-charcoal/50">চূড়ান্ত দাম, discount ও delivery charge server হিসাব করে — stock কম থাকলে order আটকে যাবে।</p>
          <div className="flex gap-2">
            <Btn onClick={createOrder} disabled={creating} className="flex-1">{creating ? "তৈরি হচ্ছে…" : "Order তৈরি করুন"}</Btn>
            <Btn variant="outline" onClick={() => setCreateOpen(false)}>বাতিল</Btn>
          </div>
        </div>
      </Modal>
    </div>
  );
}
