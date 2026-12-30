"use client";

import { useEffect, useState } from "react";
import { MessageSquare, Plus, Send } from "lucide-react";
import { api, fmtDate, type Paged, type Ticket } from "./api";
import {
  Badge, Btn, Card, Empty, Field, IconBtn, Modal, PageHead, Pagination,
  Spinner, Td, Th, inputCls, useToast,
} from "./ui";
import { useLang } from "./lang";

const PRIORITY_TONES: Record<string, string> = { low: "gray", normal: "blue", high: "amber", urgent: "red" };

export default function SupportView() {
  const { t } = useLang();
  const toast = useToast();
  const [data, setData] = useState<Paged<Ticket> | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [statusF, setStatusF] = useState("");
  const [detail, setDetail] = useState<Ticket | null>(null);
  const [reply, setReply] = useState("");
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ subject: "", name: "", email: "", phone: "", message: "", priority: "normal" });

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "20" });
      if (statusF) params.set("status", statusF);
      setData(await api.get<Paged<Ticket>>(`/tickets?${params}`));
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "লোড হয়নি", "err");
    } finally { setLoading(false); }
  };

  useEffect(() => { void load(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, statusF]);

  useEffect(() => {
    if (detail) { setStatus(detail.status); setPriority(detail.priority); setReply(""); }
  }, [detail]);

  const saveTicket = async () => {
    if (!detail) return;
    try {
      const updated = await api.put<Ticket>(`/tickets/${detail._id}`, { status, priority, reply: reply || undefined });
      toast.push("Ticket আপডেট হয়েছে");
      setDetail(updated);
      void load();
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "হয়নি", "err");
    }
  };

  const createTicket = async () => {
    if (!form.subject.trim()) { toast.push("Subject দিন", "err"); return; }
    try {
      await api.post("/tickets", {
        subject: form.subject, message: form.message, priority: form.priority,
        customer: { name: form.name, email: form.email, phone: form.phone },
      });
      toast.push("Ticket তৈরি হয়েছে");
      setCreateOpen(false);
      setForm({ subject: "", name: "", email: "", phone: "", message: "", priority: "normal" });
      void load();
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "হয়নি", "err");
    }
  };

  return (
    <div>
      <PageHead
        title={t("support")}
        sub="Customer support ticket, অভিযোগ ও contact message — reply দিলে thread-এ যোগ হয়।"
        actions={<Btn onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" aria-hidden="true" /> New ticket</Btn>}
      />

      <div className="mb-4 flex flex-wrap gap-1.5">
        {["", "open", "in_progress", "resolved", "closed"].map((s) => (
          <button key={s || "all"} type="button" onClick={() => { setStatusF(s); setPage(1); }}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.1em] transition ${statusF === s ? "bg-maroon text-ivory" : "border border-maroon/25 text-maroon hover:border-gold hover:text-gold"}`}>
            {s === "" ? "All" : s.replace("_", " ")}
          </button>
        ))}
      </div>

      <Card className="overflow-hidden">
        {loading ? <Spinner /> : !data || data.items.length === 0 ? (
          <Empty title="কোনো ticket নেই" sub="নতুন support ticket এলে এখানে দেখা যাবে।" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px]">
              <thead className="border-b border-[#E7DECD] bg-[#FBF8F1]">
                <tr><Th>Subject</Th><Th>Customer</Th><Th>Priority</Th><Th>Status</Th><Th>Replies</Th><Th /></tr>
              </thead>
              <tbody className="divide-y divide-[#E7DECD]">
                {data.items.map((tk) => (
                  <tr key={tk._id} className="transition hover:bg-[#FBF8F1]">
                    <Td>
                      <span className="font-bold text-[#33251B]">{tk.subject}</span>
                      <span className="block text-xs text-charcoal/50">{fmtDate(tk.createdAt)}</span>
                    </Td>
                    <Td>{tk.customer.name}<span className="block text-xs text-charcoal/50">{tk.customer.phone || tk.customer.email}</span></Td>
                    <Td><Badge tone={PRIORITY_TONES[tk.priority] || "gray"}>{tk.priority}</Badge></Td>
                    <Td><Badge tone={tk.status === "resolved" || tk.status === "closed" ? "green" : tk.status === "in_progress" ? "blue" : "amber"}>{tk.status.replace("_", " ")}</Badge></Td>
                    <Td>{tk.replies.length}</Td>
                    <Td><IconBtn label={`Open ${tk.subject}`} onClick={() => setDetail(tk)}><MessageSquare className="h-4 w-4" aria-hidden="true" /></IconBtn></Td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {data && <Pagination page={data.page} pages={data.pages} total={data.total} onPage={setPage} />}

      <Modal open={!!detail} onClose={() => setDetail(null)} title={detail?.subject || ""} wide>
        {detail && (
          <div className="space-y-4">
            <p className="text-sm text-charcoal/65">
              <b className="text-[#33251B]">{detail.customer.name}</b> · {detail.customer.email} · {detail.customer.phone}
            </p>
            <div className="space-y-3">
              <div className="rounded-xl border border-[#E7DECD] bg-white p-4">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-charcoal/50">{detail.customer.name || "Customer"} · {fmtDate(detail.createdAt)}</p>
                <p className="mt-1 text-sm leading-relaxed text-charcoal/80">{detail.message || "(খালি message)"}</p>
              </div>
              {detail.replies.map((r, i) => (
                <div key={i} className="ml-6 rounded-xl border border-gold/40 bg-beige/40 p-4">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-maroon">{r.from} · {fmtDate(r.at)}</p>
                  <p className="mt-1 text-sm leading-relaxed text-charcoal/80">{r.body}</p>
                </div>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Status">
                <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="open">Open</option>
                  <option value="in_progress">In progress</option>
                  <option value="resolved">Resolved</option>
                  <option value="closed">Closed</option>
                </select>
              </Field>
              <Field label="Priority">
                <select className={inputCls} value={priority} onChange={(e) => setPriority(e.target.value)}>
                  <option value="low">Low</option>
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </Field>
            </div>
            <Field label="Reply (optional)">
              <textarea rows={3} className={inputCls} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Customer-কে উত্তর লিখুন…" />
            </Field>
            <div className="flex gap-2">
              <Btn onClick={saveTicket}><Send className="h-4 w-4" aria-hidden="true" /> Save / Reply</Btn>
              <Btn variant="outline" onClick={() => setDetail(null)}>বন্ধ করুন</Btn>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="New support ticket">
        <div className="space-y-3">
          <Field label="Subject *"><input className={inputCls} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Customer name"><input className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Phone"><input className={inputCls} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
            <Field label="Email"><input className={inputCls} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
          </div>
          <Field label="Message"><textarea rows={3} className={inputCls} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} /></Field>
          <Field label="Priority">
            <select className={inputCls} value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
              <option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option>
            </select>
          </Field>
          <div className="flex gap-2">
            <Btn onClick={createTicket} className="flex-1">Ticket তৈরি করুন</Btn>
            <Btn variant="outline" onClick={() => setCreateOpen(false)}>বাতিল</Btn>
          </div>
        </div>
      </Modal>
    </div>
  );
}
