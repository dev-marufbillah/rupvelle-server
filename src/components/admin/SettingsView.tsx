"use client";

import { useEffect, useState } from "react";
import { api } from "./api";
import { Btn, Card, Field, PageHead, Spinner, Toggle, inputCls, useToast } from "./ui";
import { useLang } from "./lang";

type Tab = "general" | "branding" | "payments" | "shipping" | "seo" | "email";

type Obj = Record<string, unknown>;
const str = (o: Obj, k: string, fb = "") => (typeof o[k] === "string" ? (o[k] as string) : fb);
const num = (o: Obj, k: string, fb = 0) => (typeof o[k] === "number" ? (o[k] as number) : fb);
const bool = (o: Obj, k: string, fb = false) => (typeof o[k] === "boolean" ? (o[k] as boolean) : fb);

export default function SettingsView() {
  const { t } = useLang();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("general");
  const [all, setAll] = useState<Record<string, Obj>>({});
  const [draft, setDraft] = useState<Obj>({});
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const s = await api.get<Record<string, Obj>>("/settings");
      setAll(s);
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "লোড হয়নি", "err");
    } finally { setLoading(false); }
  };

  useEffect(() => { void load(); }, []);
  useEffect(() => { setDraft({ ...(all[tab] || {}) }); }, [tab, all]);

  const set = (k: string, v: unknown) => setDraft((d) => ({ ...d, [k]: v }));

  const save = async () => {
    try {
      await api.put("/settings", { key: tab, value: draft });
      toast.push("Settings সেভ হয়েছে");
      void load();
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "সেভ হয়নি", "err");
    }
  };

  const tabs: { id: Tab; label: string }[] = [
    { id: "general", label: "General" },
    { id: "branding", label: "Branding & Social" },
    { id: "payments", label: "Payments" },
    { id: "shipping", label: "Shipping & Courier" },
    { id: "seo", label: "SEO" },
    { id: "email", label: "Email & SMS" },
  ];

  if (loading) return (<div><PageHead title={t("settings")} /><Spinner /></div>);

  return (
    <div>
      <PageHead title={t("settings")} sub="Website-এর সব configuration — এখানে সেভ করলে database-এ সংরক্ষিত হয়।" />

      <div className="mb-4 inline-flex flex-wrap rounded-full border border-[#E7DECD] bg-white p-1 shadow-sm">
        {tabs.map((tb) => (
          <button key={tb.id} type="button" onClick={() => setTab(tb.id)}
            className={`rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-[0.12em] transition ${tab === tb.id ? "bg-maroon text-ivory" : "text-maroon hover:text-gold"}`}>
            {tb.label}
          </button>
        ))}
      </div>

      <Card className="max-w-3xl p-5">
        {tab === "general" && (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Website name"><input className={inputCls} value={str(draft, "siteName")} onChange={(e) => set("siteName", e.target.value)} /></Field>
              <Field label="Tagline"><input className={inputCls} value={str(draft, "tagline")} onChange={(e) => set("tagline", e.target.value)} /></Field>
              <Field label="Contact email"><input className={inputCls} value={str(draft, "email")} onChange={(e) => set("email", e.target.value)} /></Field>
              <Field label="Phone"><input className={inputCls} value={str(draft, "phone")} onChange={(e) => set("phone", e.target.value)} /></Field>
              <Field label="Business address"><input className={inputCls} value={str(draft, "address")} onChange={(e) => set("address", e.target.value)} /></Field>
              <Field label="Currency"><input className={inputCls} value={str(draft, "currency", "BDT")} onChange={(e) => set("currency", e.target.value)} /></Field>
              <Field label="Timezone">
                <select className={inputCls} value={str(draft, "timezone", "Asia/Dhaka")} onChange={(e) => set("timezone", e.target.value)}>
                  <option>Asia/Dhaka</option><option>UTC</option><option>Asia/Kolkata</option><option>Asia/Dubai</option>
                </select>
              </Field>
              <Field label="Language">
                <select className={inputCls} value={str(draft, "language", "bn-en")} onChange={(e) => set("language", e.target.value)}>
                  <option value="bn-en">বাংলা + English</option>
                  <option value="bn">বাংলা only</option>
                  <option value="en">English only</option>
                </select>
              </Field>
            </div>
            <Field label="Announcement bar">
              <input className={inputCls} value={str(draft, "announcement")} onChange={(e) => set("announcement", e.target.value)} placeholder="খালি রাখলে দেখা যাবে না" />
            </Field>
            <div className="flex items-center gap-3 rounded-xl border border-[#A31621]/25 bg-red-50/50 p-3.5">
              <Toggle checked={bool(draft, "maintenanceMode")} onChange={(v) => set("maintenanceMode", v)} label="Maintenance mode" />
              <span className="text-sm font-semibold text-charcoal/75">Maintenance mode (storefront-এ “coming soon” দেখাবে যখন client sync হবে)</span>
            </div>
          </div>
        )}

        {tab === "branding" && (
          <div className="space-y-3">
            <Field label="Logo URL"><input className={inputCls} value={str(draft, "logo")} onChange={(e) => set("logo", e.target.value)} placeholder="https://…/logo.png" /></Field>
            <Field label="Favicon URL"><input className={inputCls} value={str(draft, "favicon")} onChange={(e) => set("favicon", e.target.value)} /></Field>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Primary (maroon)"><input type="color" className={`${inputCls} h-10 p-1`} value={str(draft, "primaryColor", "#4A1428")} onChange={(e) => set("primaryColor", e.target.value)} /></Field>
              <Field label="Accent (gold)"><input type="color" className={`${inputCls} h-10 p-1`} value={str(draft, "accentColor", "#C6A15B")} onChange={(e) => set("accentColor", e.target.value)} /></Field>
              <Field label="Background (deep green)"><input type="color" className={`${inputCls} h-10 p-1`} value={str(draft, "backgroundColor", "#0B2E21")} onChange={(e) => set("backgroundColor", e.target.value)} /></Field>
            </div>
            <Card className="mt-2 space-y-3 border-dashed p-4">
              <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-charcoal/60">Social links</h4>
              <SocialFields value={(all.social || {}) as Obj} onSave={async (v) => { await api.put("/settings", { key: "social", value: v }); toast.push("Social links সেভ হয়েছে"); void load(); }} />
            </Card>
          </div>
        )}

        {tab === "payments" && (
          <div className="space-y-4">
            {[
              { key: "cod", label: "Cash on Delivery (COD)", desc: "গ্রাহক product হাতে পেয়ে টাকা দেবেন" },
              { key: "bkash", label: "bKash", desc: "Manual number অথবা ভবিষ্যতে API — key ছাড়া online charge হবে না" },
              { key: "nagad", label: "Nagad", desc: "Manual number অথবা ভবিষ্যতে API" },
              { key: "sslcommerz", label: "SSLCommerz", desc: "Store credential সেট করলেই online payment চালু হবে" },
            ].map((row) => (
              <div key={row.key} className="flex items-center justify-between gap-4 rounded-xl border border-[#E7DECD] px-4 py-3">
                <div>
                  <p className="text-sm font-bold text-[#33251B]">{row.label}</p>
                  <p className="text-xs text-charcoal/55">{row.desc}</p>
                </div>
                <Toggle checked={bool(draft, row.key)} onChange={(v) => set(row.key, v)} label={row.label} />
              </div>
            ))}
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="bKash number"><input className={inputCls} value={str(draft, "bkashNumber")} onChange={(e) => set("bkashNumber", e.target.value)} placeholder="01…" /></Field>
              <Field label="Nagad number"><input className={inputCls} value={str(draft, "nagadNumber")} onChange={(e) => set("nagadNumber", e.target.value)} placeholder="01…" /></Field>
            </div>
            <p className="rounded-lg bg-beige/60 px-3 py-2 text-xs leading-relaxed text-charcoal/65">
              কোনো fake payment success দেখানো হয় না — gateway credential (SSLCommerz/bKash API) সেট করা থাকলেই শুধু online payment চালু হবে। Architecture এগুলোর জন্য প্রস্তুত।
            </p>
          </div>
        )}

        {tab === "shipping" && (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Inside Dhaka charge (৳)"><input type="number" min={0} className={inputCls} value={num(draft, "insideDhaka", 60)} onChange={(e) => set("insideDhaka", Number(e.target.value) || 0)} /></Field>
              <Field label="Outside Dhaka charge (৳)"><input type="number" min={0} className={inputCls} value={num(draft, "outsideDhaka", 120)} onChange={(e) => set("outsideDhaka", Number(e.target.value) || 0)} /></Field>
              <Field label="Free delivery above (৳)"><input type="number" min={0} className={inputCls} value={num(draft, "freeAbove", 3000)} onChange={(e) => set("freeAbove", Number(e.target.value) || 0)} /></Field>
            </div>
            <Field label="Courier services (কমা দিয়ে)">
              <input className={inputCls} value={Array.isArray(draft.couriers) ? (draft.couriers as string[]).join(", ") : "Pathao, Steadfast, RedX"}
                onChange={(e) => set("couriers", e.target.value.split(",").map((s) => s.trim()).filter(Boolean))} />
            </Field>
            <Field label="Default courier">
              <select className={inputCls} value={str(draft, "defaultCourier", "Pathao")} onChange={(e) => set("defaultCourier", e.target.value)}>
                {(Array.isArray(draft.couriers) ? (draft.couriers as string[]) : ["Pathao", "Steadfast", "RedX"]).map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
            <p className="text-xs leading-relaxed text-charcoal/55">
              Pathao / Steadfast / RedX API integration-এর জন্য architecture প্রস্তুত — merchant credential সেট করলে parcel auto-booking চালু হবে। এখন courier ও tracking number manual ভাবে order-এ বসানো যায়।
            </p>
          </div>
        )}

        {tab === "seo" && (
          <div className="space-y-3">
            <Field label="Meta title"><input className={inputCls} value={str(draft, "metaTitle")} onChange={(e) => set("metaTitle", e.target.value)} /></Field>
            <Field label="Meta description"><textarea rows={3} className={inputCls} value={str(draft, "metaDescription")} onChange={(e) => set("metaDescription", e.target.value)} /></Field>
            <Field label="Keywords"><input className={inputCls} value={str(draft, "keywords")} onChange={(e) => set("keywords", e.target.value)} /></Field>
            <Field label="Open Graph image URL"><input className={inputCls} value={str(draft, "ogImage")} onChange={(e) => set("ogImage", e.target.value)} /></Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Google Analytics ID"><input className={inputCls} value={str(draft, "googleAnalyticsId")} onChange={(e) => set("googleAnalyticsId", e.target.value)} placeholder="G-XXXXXXXXXX" /></Field>
              <Field label="Search Console verification"><input className={inputCls} value={str(draft, "searchConsole")} onChange={(e) => set("searchConsole", e.target.value)} /></Field>
            </div>
            <p className="text-xs text-charcoal/55">Sitemap ও robots.txt storefront deploy-এর সময় এই SEO settings থেকে generate হবে।</p>
          </div>
        )}

        {tab === "email" && (
          <div className="space-y-4">
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-charcoal/60">Email</h4>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Provider"><input className={inputCls} value={str(draft, "provider")} onChange={(e) => set("provider", e.target.value)} placeholder="SMTP / Resend / SES" /></Field>
                <Field label="From email"><input className={inputCls} value={str(draft, "fromEmail")} onChange={(e) => set("fromEmail", e.target.value)} /></Field>
                <Field label="SMTP host"><input className={inputCls} value={str(draft, "smtpHost")} onChange={(e) => set("smtpHost", e.target.value)} /></Field>
              </div>
              <p className="text-xs leading-relaxed text-charcoal/55">
                Status: <b>{bool(draft, "configured") ? "Configured" : "Not connected"}</b> — credential env-এ সেট করলে order/registration email চালু হবে। এখন কোনো email পাঠানো হয় না।
              </p>
            </div>
            <EmailExtra value={(all.email || {}) as Obj} onChange={(v) => setAll((a) => ({ ...a, email: v }))} />
            <div className="space-y-3 border-t border-[#E7DECD] pt-4">
              <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-charcoal/60">SMS</h4>
              <SmsFields value={(all.sms || {}) as Obj} onSave={async (v) => { await api.put("/settings", { key: "sms", value: v }); toast.push("SMS settings সেভ হয়েছে"); void load(); }} />
            </div>
          </div>
        )}

        <div className="mt-5 flex gap-2">
          <Btn onClick={save}>{t("save")}</Btn>
          <Btn variant="outline" onClick={() => void load()}>বাতিল (reload)</Btn>
        </div>
      </Card>
    </div>
  );
}

function SocialFields({ value, onSave }: { value: Obj; onSave: (v: Obj) => Promise<void> }) {
  const [draft, setDraft] = useState<Obj>(value);
  useEffect(() => setDraft(value), [value]);
  const toast = useToast();
  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2">
        {(["facebook", "instagram", "youtube", "whatsapp"] as const).map((k) => (
          <Field key={k} label={k[0]!.toUpperCase() + k.slice(1)}>
            <input className={inputCls} value={str(draft, k)} onChange={(e) => setDraft({ ...draft, [k]: e.target.value })} placeholder="https://…" />
          </Field>
        ))}
      </div>
      <Btn variant="outline" className="mt-3" onClick={async () => { await onSave(draft); toast.push("Social links সেভ হয়েছে"); }}>Social links সেভ</Btn>
    </div>
  );
}

function EmailExtra({ value, onChange }: { value: Obj; onChange: (v: Obj) => void }) {
  void value; void onChange;
  return null;
}

function SmsFields({ value, onSave }: { value: Obj; onSave: (v: Obj) => Promise<void> }) {
  const [draft, setDraft] = useState<Obj>(value);
  useEffect(() => setDraft(value), [value]);
  const toast = useToast();
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Provider"><input className={inputCls} value={str(draft, "provider")} onChange={(e) => setDraft({ ...draft, provider: e.target.value })} placeholder="SSL Wireless / Twilio /local" /></Field>
        <Field label="Sender ID"><input className={inputCls} value={str(draft, "senderId")} onChange={(e) => setDraft({ ...draft, senderId: e.target.value })} /></Field>
      </div>
      <p className="text-xs leading-relaxed text-charcoal/55">
        Status: <b>{bool(draft, "configured") ? "Configured" : "Not connected"}</b> — SMS credential সেট করলে order notification SMS চালু হবে।
      </p>
      <Btn variant="outline" onClick={async () => { await onSave(draft); toast.push("SMS settings সেভ হয়েছে"); }}>SMS settings সেভ</Btn>
    </div>
  );
}
