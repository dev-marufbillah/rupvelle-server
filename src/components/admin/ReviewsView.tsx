"use client";

import { useEffect, useState } from "react";
import { BadgeCheck, MessageSquareReply, Plus, ThumbsDown, ThumbsUp, Trash2 } from "lucide-react";
import { api, fmtDate, type Paged, type Product, type Review } from "./api";
import {
  Badge, Btn, Card, CheckRow, Confirm, Empty, Field, IconBtn, Modal, PageHead,
  Pagination, Spinner, Stars, inputCls, useToast,
} from "./ui";
import { useLang } from "./lang";

type Tab = "pending" | "approved" | "rejected" | "all";

export default function ReviewsView() {
  const { t } = useLang();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("pending");
  const [data, setData] = useState<Paged<Review> & { counts: Record<string, number> } | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [replyFor, setReplyFor] = useState<Review | null>(null);
  const [replyText, setReplyText] = useState("");
  const [confirmDel, setConfirmDel] = useState<Review | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [addForm, setAddForm] = useState({ productId: "", customerName: "", rating: "5", title: "", body: "", verified: false, approved: false });

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "20" });
      if (tab !== "all") params.set("status", tab);
      setData(await api.get<Paged<Review> & { counts: Record<string, number> }>(`/reviews?${params}`));
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "লোড হয়নি", "err");
    } finally { setLoading(false); }
  };

  useEffect(() => { void load(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, tab]);

  useEffect(() => {
    if (addOpen && products.length === 0) {
      api.get<Paged<Product>>("/products?limit=200").then((d) => setProducts(d.items)).catch(() => {});
    }
  }, [addOpen, products.length]);

  const act = async (fn: () => Promise<unknown>, msg: string) => {
    try { await fn(); toast.push(msg); void load(); }
    catch (e) { toast.push(e instanceof Error ? e.message : "হয়নি", "err"); }
  };

  const tabs: { id: Tab; label: string }[] = [
    { id: "pending", label: `Pending${data ? ` (${data.counts.pending || 0})` : ""}` },
    { id: "approved", label: `Approved${data ? ` (${data.counts.approved || 0})` : ""}` },
    { id: "rejected", label: `Rejected${data ? ` (${data.counts.rejected || 0})` : ""}` },
    { id: "all", label: "All" },
  ];

  return (
    <div>
      <PageHead
        title={t("reviews")}
        sub="Approve করা review product rating-এ যোগ হয়। Reply দিলে customer দেখতে পাবেন (storefront sync পর্যায়ে)।"
        actions={<Btn onClick={() => setAddOpen(true)}><Plus className="h-4 w-4" aria-hidden="true" /> Review যোগ</Btn>}
      />

      <div className="mb-4 inline-flex rounded-full border border-[#E7DECD] bg-white p-1 shadow-sm">
        {tabs.map((tb) => (
          <button key={tb.id} type="button" onClick={() => { setTab(tb.id); setPage(1); }}
            className={`rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-[0.12em] transition ${tab === tb.id ? "bg-maroon text-ivory" : "text-maroon hover:text-gold"}`}>
            {tb.label}
          </button>
        ))}
      </div>

      {loading ? <Spinner /> : !data || data.items.length === 0 ? (
        <Card><Empty title="কোনো review নেই" sub="এই তালিকা খালি। নতুন review এলে এখানে moderation করা যাবে।" /></Card>
      ) : (
        <>
          <div className="space-y-3">
            {data.items.map((r) => (
              <Card key={r._id} className="p-5">
                <div className="flex flex-wrap items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Stars value={r.rating} size={16} />
                      {r.title && <b className="text-[#33251B]">{r.title}</b>}
                      {r.verifiedPurchase && (
                        <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                          <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" /> Verified purchase
                        </span>
                      )}
                      <Badge tone={r.status === "approved" ? "green" : r.status === "rejected" ? "red" : "amber"}>{r.status}</Badge>
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-charcoal/75">{r.body}</p>
                    {r.reply && (
                      <div className="mt-2.5 rounded-lg bg-beige/50 px-3 py-2 text-sm text-charcoal/75">
                        <b className="text-maroon">RUPVELLE:</b> {r.reply}
                      </div>
                    )}
                    <p className="mt-2 text-xs text-charcoal/50">
                      {r.customerName} · {r.productName} · {fmtDate(r.createdAt)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {r.status !== "approved" && (
                      <IconBtn label="Approve" onClick={() => void act(() => api.put(`/reviews/${r._id}`, { status: "approved" }), "Approve হয়েছে — rating আপডেট")}>
                        <ThumbsUp className="h-4 w-4" aria-hidden="true" />
                      </IconBtn>
                    )}
                    {r.status !== "rejected" && (
                      <IconBtn label="Reject" onClick={() => void act(() => api.put(`/reviews/${r._id}`, { status: "rejected" }), "Reject হয়েছে")}>
                        <ThumbsDown className="h-4 w-4" aria-hidden="true" />
                      </IconBtn>
                    )}
                    <IconBtn label="Reply" onClick={() => { setReplyFor(r); setReplyText(r.reply || ""); }}>
                      <MessageSquareReply className="h-4 w-4" aria-hidden="true" />
                    </IconBtn>
                    <IconBtn label="Delete" danger onClick={() => setConfirmDel(r)}><Trash2 className="h-4 w-4" aria-hidden="true" /></IconBtn>
                  </div>
                </div>
              </Card>
            ))}
          </div>
          <Pagination page={data.page} pages={data.pages} total={data.total} onPage={setPage} />
        </>
      )}

      <Modal open={!!replyFor} onClose={() => setReplyFor(null)} title="Review reply">
        <div className="space-y-3">
          <Field label="আপনার reply">
            <textarea rows={4} className={inputCls} value={replyText} onChange={(e) => setReplyText(e.target.value)} placeholder="ধন্যবাদ জানিয়ে reply লিখুন…" />
          </Field>
          <div className="flex gap-2">
            <Btn onClick={async () => { if (replyFor) await act(() => api.put(`/reviews/${replyFor._id}`, { reply: replyText }), "Reply সেভ হয়েছে"); setReplyFor(null); }} className="flex-1">Reply সেভ করুন</Btn>
            <Btn variant="outline" onClick={() => setReplyFor(null)}>বাতিল</Btn>
          </div>
        </div>
      </Modal>

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="নতুন review যোগ করুন">
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Product *">
              <select className={inputCls} value={addForm.productId} onChange={(e) => setAddForm({ ...addForm, productId: e.target.value })}>
                <option value="">— নির্বাচন করুন —</option>
                {products.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
              </select>
            </Field>
            <Field label="Customer name">
              <input className={inputCls} value={addForm.customerName} onChange={(e) => setAddForm({ ...addForm, customerName: e.target.value })} />
            </Field>
            <Field label="Rating (1–5)">
              <select className={inputCls} value={addForm.rating} onChange={(e) => setAddForm({ ...addForm, rating: e.target.value })}>
                {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} star</option>)}
              </select>
            </Field>
            <Field label="Title">
              <input className={inputCls} value={addForm.title} onChange={(e) => setAddForm({ ...addForm, title: e.target.value })} />
            </Field>
          </div>
          <Field label="Review"><textarea rows={3} className={inputCls} value={addForm.body} onChange={(e) => setAddForm({ ...addForm, body: e.target.value })} /></Field>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <CheckRow checked={addForm.verified} onChange={(v) => setAddForm({ ...addForm, verified: v })} label="Verified purchase" />
            <CheckRow checked={addForm.approved} onChange={(v) => setAddForm({ ...addForm, approved: v })} label="সাথে সাথে approve করুন" />
          </div>
          <div className="flex gap-2">
            <Btn onClick={async () => {
              if (!addForm.productId) { toast.push("Product নির্বাচন করুন", "err"); return; }
              await act(() => api.post("/reviews", {
                productId: addForm.productId, customerName: addForm.customerName,
                rating: Number(addForm.rating), title: addForm.title, body: addForm.body,
                verifiedPurchase: addForm.verified, status: addForm.approved ? "approved" : "pending",
              }), "Review যোগ হয়েছে");
              setAddOpen(false);
            }} className="flex-1">যোগ করুন</Btn>
            <Btn variant="outline" onClick={() => setAddOpen(false)}>বাতিল</Btn>
          </div>
        </div>
      </Modal>

      <Confirm
        open={!!confirmDel} title="Review মুছে ফেলবেন?"
        body="এই review স্থায়ীভাবে মুছে যাবে এবং product rating পুনরায় হিসাব হবে।"
        onCancel={() => setConfirmDel(null)}
        onConfirm={async () => { if (confirmDel) await act(() => api.del(`/reviews/${confirmDel._id}`), "মুছে গেছে"); setConfirmDel(null); }}
      />
    </div>
  );
}
