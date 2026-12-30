"use client";

import { useEffect, useState } from "react";
import { Mail, Pencil, Plus, Trash2 } from "lucide-react";
import { api, fmtDay, type Coupon, type Paged } from "./api";
import {
  Badge, Btn, Card, Confirm, Empty, Field, IconBtn, Modal, PageHead,
  Pagination, Spinner, Td, Th, Toggle, inputCls, useToast,
} from "./ui";
import { useLang } from "./lang";

interface Subscriber { _id: string; email: string; active: boolean; createdAt: string }

type Tab = "coupons" | "subscribers";

export default function MarketingView() {
  const { t } = useLang();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("coupons");
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Coupon | null>(null);
  const [form, setForm] = useState({ code: "", type: "percent", value: "", minOrder: "", expiry: "", usageLimit: "", active: true, description: "" });
  const [confirmDel, setConfirmDel] = useState<Coupon | null>(null);

  const [subs, setSubs] = useState<Paged<Subscriber> | null>(null);
  const [subPage, setSubPage] = useState(1);

  const loadCoupons = async () => {
    setLoading(true);
    try {
      const d = await api.get<Paged<Coupon>>("/coupons?limit=100");
      setCoupons(d.items);
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "লোড হয়নি", "err");
    } finally { setLoading(false); }
  };

  const loadSubs = async () => {
    try { setSubs(await api.get<Paged<Subscriber>>(`/subscribers?page=${subPage}&limit=20`)); }
    catch (e) { toast.push(e instanceof Error ? e.message : "লোড হয়নি", "err"); }
  };

  useEffect(() => { void loadCoupons(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (tab === "subscribers") void loadSubs(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, subPage]);

  const save = async () => {
    if (!form.code.trim()) { toast.push("Coupon code দিন", "err"); return; }
    const payload = {
      code: form.code, type: form.type,
      value: Number(form.value) || 0,
      minOrder: Number(form.minOrder) || 0,
      expiry: form.expiry || undefined,
      usageLimit: Number(form.usageLimit) || 0,
      active: form.active, description: form.description,
    };
    try {
      if (editing) await api.put(`/coupons/${editing._id}`, payload);
      else await api.post("/coupons", payload);
      toast.push("Coupon সেভ হয়েছে");
      setFormOpen(false);
      void loadCoupons();
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "সেভ হয়নি", "err");
    }
  };

  const openCreate = () => {
    setEditing(null);
    setForm({ code: "", type: "percent", value: "", minOrder: "", expiry: "", usageLimit: "", active: true, description: "" });
    setFormOpen(true);
  };

  const openEdit = (c: Coupon) => {
    setEditing(c);
    setForm({
      code: c.code, type: c.type, value: String(c.value), minOrder: String(c.minOrder),
      expiry: c.expiry ? c.expiry.slice(0, 10) : "", usageLimit: String(c.usageLimit || ""),
      active: c.active, description: c.description,
    });
    setFormOpen(true);
  };

  return (
    <div>
      <PageHead
        title={t("coupons")}
        sub="Discount coupon, free-shipping offer ও newsletter subscriber — storefront checkout server-side এগুলো যাচাই করে।"
        actions={tab === "coupons" ? <Btn onClick={openCreate}><Plus className="h-4 w-4" aria-hidden="true" /> Coupon</Btn> : undefined}
      />

      <div className="mb-4 inline-flex rounded-full border border-[#E7DECD] bg-white p-1 shadow-sm">
        <button type="button" onClick={() => setTab("coupons")}
          className={`rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-[0.12em] transition ${tab === "coupons" ? "bg-maroon text-ivory" : "text-maroon hover:text-gold"}`}>
          Coupons
        </button>
        <button type="button" onClick={() => setTab("subscribers")}
          className={`rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-[0.12em] transition ${tab === "subscribers" ? "bg-maroon text-ivory" : "text-maroon hover:text-gold"}`}>
          Subscribers
        </button>
      </div>

      {tab === "coupons" ? (
        loading ? <Spinner /> : coupons.length === 0 ? (
          <Card><Empty title="কোনো coupon নেই" sub="প্রথম coupon তৈরি করুন — যেমন EID15 (15% off)।" /></Card>
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px]">
                <thead className="border-b border-[#E7DECD] bg-[#FBF8F1]">
                  <tr><Th>Code</Th><Th>Type</Th><Th>Value</Th><Th>Min order</Th><Th>Usage</Th><Th>Expiry</Th><Th>Status</Th><Th /></tr>
                </thead>
                <tbody className="divide-y divide-[#E7DECD]">
                  {coupons.map((c) => (
                    <tr key={c._id} className="transition hover:bg-[#FBF8F1]">
                      <Td><b className="tracking-wide text-[#33251B]">{c.code}</b>{c.description && <span className="block text-xs text-charcoal/50">{c.description}</span>}</Td>
                      <Td><Badge tone="gold">{c.type === "free_shipping" ? "Free shipping" : c.type}</Badge></Td>
                      <Td>{c.type === "free_shipping" ? "—" : c.type === "percent" ? `${c.value}%` : `৳${c.value}`}</Td>
                      <Td>{c.minOrder > 0 ? `৳${c.minOrder.toLocaleString("en-IN")}` : "—"}</Td>
                      <Td>
                        {c.usedCount}{c.usageLimit > 0 ? ` / ${c.usageLimit}` : " (unlimited)"}
                        {c.usageLimit > 0 && (
                          <span className="mt-1 block h-1.5 w-24 overflow-hidden rounded-full bg-beige/70">
                            <span className="block h-full bg-gold" style={{ width: `${Math.min(100, (c.usedCount / c.usageLimit) * 100)}%` }} />
                          </span>
                        )}
                      </Td>
                      <Td>{c.expiry ? fmtDay(c.expiry) : "—"}</Td>
                      <Td>{c.active ? <Badge tone="green">Active</Badge> : <Badge tone="gray">Off</Badge>}</Td>
                      <Td>
                        <div className="flex gap-0.5">
                          <IconBtn label={`Edit ${c.code}`} onClick={() => openEdit(c)}><Pencil className="h-4 w-4" aria-hidden="true" /></IconBtn>
                          <IconBtn label={`Delete ${c.code}`} danger onClick={() => setConfirmDel(c)}><Trash2 className="h-4 w-4" aria-hidden="true" /></IconBtn>
                        </div>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )
      ) : subs === null ? (
        <Spinner />
      ) : subs.items.length === 0 ? (
        <Card><Empty title="কোনো subscriber নেই" sub="Storefront newsletter থেকে subscribe করলে এখানে দেখা যাবে।" /></Card>
      ) : (
        <>
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px]">
                <thead className="border-b border-[#E7DECD] bg-[#FBF8F1]">
                  <tr><Th>Email</Th><Th>Subscribed</Th><Th>Status</Th><Th /></tr>
                </thead>
                <tbody className="divide-y divide-[#E7DECD]">
                  {subs.items.map((s) => (
                    <tr key={s._id} className="transition hover:bg-[#FBF8F1]">
                      <Td><span className="flex items-center gap-2"><Mail className="h-4 w-4 text-gold" aria-hidden="true" />{s.email}</span></Td>
                      <Td>{fmtDay(s.createdAt)}</Td>
                      <Td>{s.active ? <Badge tone="green">Active</Badge> : <Badge tone="gray">Off</Badge>}</Td>
                      <Td><IconBtn label={`Remove ${s.email}`} danger onClick={async () => { await api.del(`/subscribers?id=${s._id}`); toast.push("সরানো হয়েছে"); void loadSubs(); }}><Trash2 className="h-4 w-4" aria-hidden="true" /></IconBtn></Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
          <Pagination page={subs.page} pages={subs.pages} total={subs.total} onPage={setSubPage} />
        </>
      )}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? "Edit coupon" : "New coupon"}>
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Code *"><input className={`${inputCls} uppercase`} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="EID15" /></Field>
            <Field label="Type">
              <select className={inputCls} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                <option value="percent">Percentage (%)</option>
                <option value="fixed">Fixed amount (৳)</option>
                <option value="free_shipping">Free shipping</option>
              </select>
            </Field>
            <Field label="Value"><input type="number" min={0} className={inputCls} value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} disabled={form.type === "free_shipping"} /></Field>
            <Field label="Minimum order (৳)"><input type="number" min={0} className={inputCls} value={form.minOrder} onChange={(e) => setForm({ ...form, minOrder: e.target.value })} /></Field>
            <Field label="Expiry"><input type="date" className={inputCls} value={form.expiry} onChange={(e) => setForm({ ...form, expiry: e.target.value })} /></Field>
            <Field label="Usage limit (0 = unlimited)"><input type="number" min={0} className={inputCls} value={form.usageLimit} onChange={(e) => setForm({ ...form, usageLimit: e.target.value })} /></Field>
          </div>
          <Field label="বিবরণ"><input className={inputCls} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Eid campaign 15% off" /></Field>
          <div className="flex items-center gap-3">
            <Toggle checked={form.active} onChange={(v) => setForm({ ...form, active: v })} label="Active" />
            <span className="text-sm font-semibold text-charcoal/75">Active</span>
          </div>
          <div className="flex gap-2">
            <Btn onClick={save} className="flex-1">{t("save")}</Btn>
            <Btn variant="outline" onClick={() => setFormOpen(false)}>বাতিল</Btn>
          </div>
        </div>
      </Modal>

      <Confirm
        open={!!confirmDel} title="Coupon মুছে ফেলবেন?"
        body={`"${confirmDel?.code}" couponটি মুছে যাবে।`}
        onCancel={() => setConfirmDel(null)}
        onConfirm={async () => { if (confirmDel) { await api.del(`/coupons/${confirmDel._id}`); toast.push("মুছে গেছে"); void loadCoupons(); } setConfirmDel(null); }}
      />
    </div>
  );
}
