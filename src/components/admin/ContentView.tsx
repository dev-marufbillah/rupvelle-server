"use client";

import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { api } from "./api";
import {
  Badge, Btn, Card, Field, Modal, PageHead, Spinner, Toggle, inputCls, useToast,
} from "./ui";
import { useLang } from "./lang";

interface PageDoc { _id: string; slug: string; title: string; body: string; status: string }
interface HomepageSettings { showEditorial: boolean; showPromo: boolean; showStory: boolean; showNewsletter: boolean; sectionOrder: string[] }
interface GeneralSettings { announcement?: string; maintenanceMode?: boolean; [k: string]: unknown }

const SECTION_META: Record<string, { label: string; desc: string }> = {
  collection: { label: "Collection finale", desc: "সব collection rail-এ (hero-র পর মূল shop মুহূর্ত)" },
  editorial: { label: "Editorial banner", desc: "Campaign-এর বড় visual break" },
  promo: { label: "Promo countdown", desc: "Offer countdown urgency" },
  story: { label: "Brand story / trust", desc: "COD, delivery, exchange cards" },
  newsletter: { label: "Newsletter", desc: "Email capture (footer-এর আগে)" },
};

type Tab = "pages" | "homepage" | "announcement";

export default function ContentView() {
  const { t } = useLang();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("pages");
  const [pages, setPages] = useState<PageDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSlug, setSelectedSlug] = useState("");
  const [draft, setDraft] = useState({ title: "", body: "", status: "published" });
  const [createOpen, setCreateOpen] = useState(false);
  const [newPage, setNewPage] = useState({ title: "", slug: "", body: "", status: "published" });

  const [homepage, setHomepage] = useState<HomepageSettings | null>(null);
  const [general, setGeneral] = useState<GeneralSettings>({});

  const load = async () => {
    setLoading(true);
    try {
      const [p, s] = await Promise.all([
        api.get<{ items: PageDoc[] }>("/content"),
        api.get<Record<string, Record<string, unknown>>>("/settings"),
      ]);
      setPages(p.items);
      if (p.items[0] && !selectedSlug) selectPage(p.items[0]);
      if (s.homepage) setHomepage(s.homepage as unknown as HomepageSettings);
      if (s.general) setGeneral(s.general as GeneralSettings);
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "লোড হয়নি", "err");
    } finally { setLoading(false); }
  };

  useEffect(() => { void load(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectPage = (p: PageDoc) => {
    setSelectedSlug(p.slug);
    setDraft({ title: p.title, body: p.body, status: p.status });
  };

  const savePage = async () => {
    try {
      await api.put("/content", { slug: selectedSlug, ...draft });
      toast.push("Page সেভ হয়েছে");
      void load();
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "সেভ হয়নি", "err");
    }
  };

  const saveHomepage = async (next: HomepageSettings, msg: string) => {
    setHomepage(next);
    try {
      await api.put("/settings", { key: "homepage", value: next });
      toast.push(msg);
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "সেভ হয়নি", "err");
    }
  };

  const moveSection = (i: number, dir: 1 | -1) => {
    if (!homepage) return;
    const order = [...homepage.sectionOrder];
    const j = i + dir;
    if (j < 0 || j >= order.length) return;
    const tmp = order[i]!; order[i] = order[j]!; order[j] = tmp;
    void saveHomepage({ ...homepage, sectionOrder: order }, "Section order আপডেট হয়েছে");
  };

  const saveAnnouncement = async () => {
    try {
      await api.put("/settings", { key: "general", value: { ...general, announcement: String(general.announcement || "") } });
      toast.push("Announcement সেভ হয়েছে");
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "সেভ হয়নি", "err");
    }
  };

  const tabs: { id: Tab; label: string }[] = [
    { id: "pages", label: "CMS Pages" },
    { id: "homepage", label: "Homepage sections" },
    { id: "announcement", label: "Announcement bar" },
  ];

  const toggleKey: { key: keyof HomepageSettings; label: string; desc: string }[] = [
    { key: "showEditorial", label: "Editorial banner", desc: SECTION_META.editorial!.desc },
    { key: "showPromo", label: "Promo countdown", desc: SECTION_META.promo!.desc },
    { key: "showStory", label: "Brand story", desc: SECTION_META.story!.desc },
    { key: "showNewsletter", label: "Newsletter", desc: SECTION_META.newsletter!.desc },
  ];

  return (
    <div>
      <PageHead
        title={t("content")}
        sub="Static page, homepage section on/off ও order, announcement bar — এই server-এর settings থেকেই storefront নিয়ন্ত্রিত হবে।"
        actions={tab === "pages" ? <Btn onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" aria-hidden="true" /> New page</Btn> : undefined}
      />

      <div className="mb-4 inline-flex flex-wrap rounded-full border border-[#E7DECD] bg-white p-1 shadow-sm">
        {tabs.map((tb) => (
          <button key={tb.id} type="button" onClick={() => setTab(tb.id)}
            className={`rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-[0.12em] transition ${tab === tb.id ? "bg-maroon text-ivory" : "text-maroon hover:text-gold"}`}>
            {tb.label}
          </button>
        ))}
      </div>

      {loading ? <Spinner /> : tab === "pages" ? (
        <div className="grid gap-4 lg:grid-cols-[300px_1fr]">
          <Card className="h-fit divide-y divide-[#E7DECD] overflow-hidden">
            {pages.length === 0 && <p className="px-4 py-6 text-sm text-charcoal/55">কোনো page নেই।</p>}
            {pages.map((p) => (
              <button
                key={p._id} type="button" onClick={() => selectPage(p)}
                className={`flex w-full items-center justify-between px-4 py-3 text-left text-sm transition ${selectedSlug === p.slug ? "bg-beige/60" : "hover:bg-[#FBF8F1]"}`}
              >
                <span>
                  <b className="text-[#33251B]">{p.title}</b>
                  <span className="block text-xs text-charcoal/50">/{p.slug}</span>
                </span>
                <Badge tone={p.status === "published" ? "green" : "gray"}>{p.status}</Badge>
              </button>
            ))}
          </Card>
          {selectedSlug ? (
            <Card className="space-y-3 p-5">
              <div className="grid gap-3 sm:grid-cols-[1fr_160px]">
                <Field label="Title"><input className={inputCls} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></Field>
                <Field label="Status">
                  <select className={inputCls} value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value })}>
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                  </select>
                </Field>
              </div>
              <Field label="Body (plain text)">
                <textarea rows={14} className={`${inputCls} font-mono text-[13px]`} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} />
              </Field>
              <Btn onClick={savePage}>সেভ করুন</Btn>
            </Card>
          ) : (
            <Card className="flex items-center justify-center p-10 text-sm text-charcoal/55">বাম থেকে page নির্বাচন করুন।</Card>
          )}
        </div>
      ) : tab === "homepage" ? (
        homepage ? (
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-5">
              <h3 className="font-display text-xl font-semibold text-[#33251B]">Section visibility</h3>
              <ul className="mt-3 divide-y divide-[#E7DECD]">
                {toggleKey.map((row) => (
                  <li key={row.key} className="flex items-center justify-between gap-4 py-3.5">
                    <div>
                      <p className="text-sm font-bold text-[#33251B]">{row.label}</p>
                      <p className="text-xs text-charcoal/55">{row.desc}</p>
                    </div>
                    <Toggle
                      checked={!!homepage[row.key]}
                      label={row.label}
                      onChange={(v) => void saveHomepage({ ...homepage, [row.key]: v }, "Visibility আপডেট হয়েছে")}
                    />
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs leading-relaxed text-charcoal/50">
                Collection finale সবসময় দেখা যায় — এটাই মূল shop মুহূর্ত। বাকি section গুলো এখান থেকে on/off করা যাবে, সঙ্গে সঙ্গে storefront-এ প্রতিফলিত হবে (client demo-তে localStorage, server API sync পর্যায়ে)।
              </p>
            </Card>
            <Card className="p-5">
              <h3 className="font-display text-xl font-semibold text-[#33251B]">Section order</h3>
              <ol className="mt-3 space-y-2">
                {homepage.sectionOrder.map((s, i) => (
                  <li key={s + i} className="flex items-center gap-3 rounded-xl border border-[#E7DECD] bg-[#FBF8F1] px-3.5 py-2.5">
                    <span className="w-5 text-center text-xs font-bold text-charcoal/40">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <b className="block truncate text-sm text-[#33251B]">{SECTION_META[s]?.label || s}</b>
                      <span className="block truncate text-xs text-charcoal/50">{SECTION_META[s]?.desc}</span>
                    </span>
                    <button type="button" disabled={i === 0} onClick={() => moveSection(i, -1)} aria-label={`Move ${s} up`} className="rounded-full border border-maroon/25 p-1.5 text-maroon transition hover:border-gold hover:text-gold disabled:opacity-30">
                      <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button type="button" disabled={i === homepage.sectionOrder.length - 1} onClick={() => moveSection(i, 1)} aria-label={`Move ${s} down`} className="rounded-full border border-maroon/25 p-1.5 text-maroon transition hover:border-gold hover:text-gold disabled:opacity-30">
                      <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ol>
            </Card>
          </div>
        ) : <Card><Spinner /></Card>
      ) : (
        <Card className="max-w-2xl space-y-3 p-5">
          <Field label="Announcement bar text">
            <input className={inputCls} value={String(general.announcement || "")} onChange={(e) => setGeneral({ ...general, announcement: e.target.value })} placeholder="যেমন: Eid Sale — 15% off, code EID15" />
          </Field>
          <p className="text-xs leading-relaxed text-charcoal/55">খালি রাখলে announcement bar দেখানো হবে না। Header-এ এই text দেখা যাবে (storefront sync পর্যায়ে)।</p>
          <Btn onClick={saveAnnouncement}>সেভ করুন</Btn>
        </Card>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="নতুন CMS page">
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Title *"><input className={inputCls} value={newPage.title} onChange={(e) => setNewPage({ ...newPage, title: e.target.value })} /></Field>
            <Field label="Slug (খালি রাখলে title থেকে)"><input className={inputCls} value={newPage.slug} onChange={(e) => setNewPage({ ...newPage, slug: e.target.value })} placeholder="my-page" /></Field>
          </div>
          <Field label="Body"><textarea rows={6} className={inputCls} value={newPage.body} onChange={(e) => setNewPage({ ...newPage, body: e.target.value })} /></Field>
          <Field label="Status">
            <select className={inputCls} value={newPage.status} onChange={(e) => setNewPage({ ...newPage, status: e.target.value })}>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
            </select>
          </Field>
          <div className="flex gap-2">
            <Btn onClick={async () => {
              if (!newPage.title.trim()) { toast.push("Title দিন", "err"); return; }
              try {
                await api.post("/content", newPage);
                toast.push("Page তৈরি হয়েছে");
                setCreateOpen(false);
                setNewPage({ title: "", slug: "", body: "", status: "published" });
                void load();
              } catch (e) { toast.push(e instanceof Error ? e.message : "হয়নি", "err"); }
            }} className="flex-1">তৈরি করুন</Btn>
            <Btn variant="outline" onClick={() => setCreateOpen(false)}>বাতিল</Btn>
          </div>
        </div>
      </Modal>
    </div>
  );
}
