"use client";

import { useEffect, useState } from "react";
import { Database, Download, Pencil, Plus, ShieldCheck, Trash2 } from "lucide-react";
import {
  api, downloadJson, fmtDate, type Paged, type StaffMember,
} from "./api";
import {
  Badge, Btn, Card, CheckRow, Confirm, Empty, Field, Modal, PageHead,
  Pagination, Spinner, Td, Th, inputCls, useToast,
} from "./ui";
import { useLang } from "./lang";

const ROLE_LABELS: Record<string, string> = {
  super_admin: "Super Admin", admin: "Admin", manager: "Manager",
  product_manager: "Product Manager", order_manager: "Order Manager",
  inventory_manager: "Inventory Manager", support: "Customer Support", marketing: "Marketing Manager",
};

const PERMISSION_MATRIX: Record<string, string[]> = {
  super_admin: ["সবকিছু"],
  admin: ["Products", "Orders", "Customers", "Inventory", "Coupons", "Reviews", "Returns", "Media", "Content", "Reports", "Settings"],
  manager: ["Products", "Orders", "Customers", "Inventory", "Reviews", "Returns", "Reports"],
  product_manager: ["Products", "Categories", "Collections", "Inventory", "Media", "Reviews"],
  order_manager: ["Orders", "Customers", "Returns"],
  inventory_manager: ["Inventory", "Products"],
  support: ["Tickets", "Orders", "Customers", "Returns"],
  marketing: ["Coupons", "Content", "Media", "Subscribers", "Reports"],
};

interface SystemData {
  dbMode: string; modeLabel: string; uptimeSec: number; nodeEnv: string;
  counts: Record<string, number>;
  env: Record<string, boolean>;
}

interface AuditRow { _id: string; actor?: string; action?: string; entity?: string; details?: string; email?: string; success?: boolean; reason?: string; ip?: string; createdAt: string }

type Tab = "overview" | "staff" | "audit";

export default function SystemView({ initialTab = "overview" }: { initialTab?: "overview" | "staff" | "audit" }) {
  const { t } = useLang();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>(initialTab);
  const [system, setSystem] = useState<SystemData | null>(null);
  const [staff, setStaff] = useState<StaffMember[] | null>(null);
  const [staffErr, setStaffErr] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "admin", active: true });
  const [confirmDel, setConfirmDel] = useState<StaffMember | null>(null);

  const [auditKind, setAuditKind] = useState<"audit" | "logins">("audit");
  const [auditData, setAuditData] = useState<Paged<AuditRow> | null>(null);
  const [auditPage, setAuditPage] = useState(1);

  const loadSystem = async () => {
    try { setSystem(await api.get<SystemData>("/system")); }
    catch (e) { toast.push(e instanceof Error ? e.message : "লোড হয়নি", "err"); }
  };

  const loadStaff = async () => {
    try {
      const d = await api.get<{ items: StaffMember[] }>("/staff");
      setStaff(d.items);
      setStaffErr("");
    } catch (e) {
      setStaffErr(e instanceof Error ? e.message : "লোড হয়নি");
      setStaff([]);
    }
  };

  const loadAudit = async () => {
    try {
      setAuditData(await api.get<Paged<AuditRow>>(`/audit?kind=${auditKind}&page=${auditPage}&limit=20`));
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "লোড হয়নি", "err");
    }
  };

  useEffect(() => { void loadSystem(); }, []);
  useEffect(() => { if (tab === "staff") void loadStaff(); }, [tab]); // eslint-disable-line
  useEffect(() => { if (tab === "audit") void loadAudit(); }, [tab, auditKind, auditPage]); // eslint-disable-line

  const backup = async () => {
    try {
      const [prods, cats, cols, settings, sys] = await Promise.all([
        api.get<Paged<unknown>>("/products?limit=200"),
        api.get<{ items: unknown[] }>("/categories"),
        api.get<{ items: unknown[] }>("/collections"),
        api.get("/settings"),
        api.get("/system"),
      ]);
      downloadJson(`rupvelle-backup-${new Date().toISOString().slice(0, 10)}.json`, {
        exportedAt: new Date().toISOString(),
        system: sys,
        settings,
        products: prods.items,
        categories: cats.items,
        collections: cols.items,
      });
      toast.push("Backup JSON ডাউনলোড হয়েছে");
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "Backup হয়নি", "err");
    }
  };

  const saveStaff = async () => {
    if (!form.name.trim() || !form.email.trim()) { toast.push("Name ও email দিন", "err"); return; }
    if (!editing && form.password.length < 8) { toast.push("Password কমপক্ষে 8 অক্ষরের দিন", "err"); return; }
    try {
      if (editing) {
        const payload: Record<string, unknown> = { name: form.name, role: form.role, active: form.active };
        if (form.password) payload.password = form.password;
        await api.put(`/staff/${editing._id}`, payload);
      } else {
        await api.post("/staff", form);
      }
      toast.push("Staff সেভ হয়েছে");
      setFormOpen(false);
      void loadStaff();
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "সেভ হয়নি", "err");
    }
  };

  const tabs: { id: Tab; label: string }[] = [
    { id: "overview", label: "System status" },
    { id: "staff", label: t("staff") },
    { id: "audit", label: "Audit logs" },
  ];

  return (
    <div>
      <PageHead
        title={t("system")}
        sub="Database, environment, staff permission (RBAC) ও activity audit — security-র সব তথ্য এক জায়গায়।"
        actions={tab === "staff" ? (
          <Btn onClick={() => { setEditing(null); setForm({ name: "", email: "", password: "", role: "admin", active: true }); setFormOpen(true); }}>
            <Plus className="h-4 w-4" aria-hidden="true" /> Staff যোগ
          </Btn>
        ) : undefined}
      />

      <div className="mb-4 inline-flex flex-wrap rounded-full border border-[#E7DECD] bg-white p-1 shadow-sm">
        {tabs.map((tb) => (
          <button key={tb.id} type="button" onClick={() => setTab(tb.id)}
            className={`rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-[0.12em] transition ${tab === tb.id ? "bg-maroon text-ivory" : "text-maroon hover:text-gold"}`}>
            {tb.label}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        !system ? <Spinner label="System status লোড হচ্ছে…" /> : (
          <div className="space-y-5">
            <Card className={`flex flex-wrap items-center gap-3 p-5 ${system.dbMode === "memory-demo" ? "border-amber-300 bg-amber-50" : ""}`}>
              <Database className={`h-8 w-8 ${system.dbMode === "memory-demo" ? "text-amber-600" : "text-gold"}`} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="font-display text-xl font-semibold text-[#33251B]">{system.modeLabel}</p>
                <p className="text-sm text-charcoal/60">
                  Node: {system.nodeEnv} · Uptime: {Math.floor(system.uptimeSec / 60)} min · API health: <b className="text-emerald-700">OK</b>
                </p>
                {system.dbMode === "memory-demo" && (
                  <p className="mt-1 text-xs leading-relaxed text-amber-800">
                    এখন data in-memory MongoDB-তে আছে — server restart হলে demo data মুছে যাবে। Production-এ Vercel env-এ <b>MONGODB_URI</b> সেট করলেই Atlas MongoDB চালু হবে, একই code।
                  </p>
                )}
              </div>
              <Btn variant="outline" onClick={backup}><Download className="h-4 w-4" aria-hidden="true" /> Backup JSON</Btn>
            </Card>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card className="p-5">
                <h3 className="font-display text-xl font-semibold text-[#33251B]">Collections</h3>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {Object.entries(system.counts).map(([k, v]) => (
                    <div key={k} className="rounded-xl border border-[#E7DECD] bg-[#FBF8F1] px-3 py-2.5 text-center">
                      <p className="font-display text-xl font-semibold text-maroon">{v}</p>
                      <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-charcoal/55">{k}</p>
                    </div>
                  ))}
                </div>
              </Card>
              <Card className="p-5">
                <h3 className="font-display flex items-center gap-2 text-xl font-semibold text-[#33251B]">
                  <ShieldCheck className="h-5 w-5 text-gold" aria-hidden="true" /> Environment
                </h3>
                <ul className="mt-3 space-y-2">
                  {Object.entries(system.env).map(([k, okv]) => (
                    <li key={k} className="flex items-center justify-between rounded-lg border border-[#E7DECD] px-3 py-2 text-sm">
                      <span className="font-mono text-[13px] text-charcoal/75">{k}</span>
                      {okv ? <Badge tone="green">Set</Badge> : <Badge tone="gray">Missing</Badge>}
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-xs leading-relaxed text-charcoal/55">
                  Cloudinary key সেট করলে media cloud upload চালু হবে। Two-factor authentication-এর জন্য architecture প্রস্তুত (TOTP) — credential flow পরের ধাপে।
                </p>
              </Card>
            </div>
          </div>
        )
      )}

      {tab === "staff" && (
        <div className="space-y-5">
          {staffErr ? (
            <Card><Empty title="Staff list দেখা যাচ্ছে না" sub={staffErr + " — Staff তৈরি/দেখা শুধু Super Admin-এর অনুমতি।"} /></Card>
          ) : staff === null ? <Spinner /> : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px]">
                  <thead className="border-b border-[#E7DECD] bg-[#FBF8F1]">
                    <tr><Th>Name</Th><Th>Email</Th><Th>Role</Th><Th>Last login</Th><Th>Status</Th><Th /></tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7DECD]">
                    {staff.map((s) => (
                      <tr key={s._id} className="transition hover:bg-[#FBF8F1]">
                        <Td><b className="text-[#33251B]">{s.name}</b></Td>
                        <Td>{s.email}</Td>
                        <Td><Badge tone={s.role === "super_admin" ? "maroon" : "gold"}>{ROLE_LABELS[s.role] || s.role}</Badge></Td>
                        <Td>{s.lastLoginAt ? fmtDate(s.lastLoginAt) : "—"}</Td>
                        <Td>{s.active ? <Badge tone="green">Active</Badge> : <Badge tone="red">Deactivated</Badge>}</Td>
                        <Td>
                          <div className="flex gap-0.5">
                            <Btn variant="outline" onClick={() => { setEditing(s); setForm({ name: s.name, email: s.email, password: "", role: s.role, active: s.active }); setFormOpen(true); }}>
                              <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> Edit
                            </Btn>
                            <Btn variant="ghost" onClick={() => setConfirmDel(s)}><Trash2 className="h-3.5 w-3.5" aria-hidden="true" /></Btn>
                          </div>
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          <Card className="p-5">
            <h3 className="font-display text-xl font-semibold text-[#33251B]">Role permissions (server-enforced)</h3>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
              {Object.entries(PERMISSION_MATRIX).map(([role, perms]) => (
                <div key={role} className="rounded-xl border border-[#E7DECD] bg-[#FBF8F1] p-3.5">
                  <p className="text-sm font-bold text-maroon">{ROLE_LABELS[role] || role}</p>
                  <p className="mt-1 text-xs leading-relaxed text-charcoal/60">{perms.join(" · ")}</p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs leading-relaxed text-charcoal/55">
              প্রতিটি API request server-এ role যাচাই করে — UI-তে menu লুকানো শুধু সাজসজ্জা, নিরাপত্তা backend-এ।
            </p>
          </Card>
        </div>
      )}

      {tab === "audit" && (
        <div className="space-y-4">
          <div className="inline-flex rounded-full border border-[#E7DECD] bg-white p-1 shadow-sm">
            <button type="button" onClick={() => { setAuditKind("audit"); setAuditPage(1); }}
              className={`rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-[0.12em] transition ${auditKind === "audit" ? "bg-maroon text-ivory" : "text-maroon hover:text-gold"}`}>
              Activity
            </button>
            <button type="button" onClick={() => { setAuditKind("logins"); setAuditPage(1); }}
              className={`rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-[0.12em] transition ${auditKind === "logins" ? "bg-maroon text-ivory" : "text-maroon hover:text-gold"}`}>
              Login history
            </button>
          </div>
          {!auditData ? <Spinner /> : auditData.items.length === 0 ? (
            <Card><Empty title="কোনো log নেই" sub="Admin activity ও login প্রচেষ্টা এখানে record হবে।" /></Card>
          ) : (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px]">
                  <thead className="border-b border-[#E7DECD] bg-[#FBF8F1]">
                    <tr>
                      {auditKind === "audit" ? (<><Th>Actor</Th><Th>Action</Th><Th>Entity</Th><Th>Details</Th><Th>IP</Th><Th>Time</Th></>) : (<><Th>Email</Th><Th>Result</Th><Th>Reason</Th><Th>IP</Th><Th>Time</Th></>)}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E7DECD]">
                    {auditData.items.map((r) => (
                      <tr key={r._id} className="transition hover:bg-[#FBF8F1]">
                        {auditKind === "audit" ? (
                          <>
                            <Td>{r.actor}</Td><Td><Badge tone="gold">{r.action}</Badge></Td><Td>{r.entity}</Td>
                            <Td><span className="line-clamp-1 max-w-[240px]">{r.details}</span></Td><Td>{r.ip || "—"}</Td><Td>{fmtDate(r.createdAt)}</Td>
                          </>
                        ) : (
                          <>
                            <Td>{r.email}</Td>
                            <Td>{r.success ? <Badge tone="green">Success</Badge> : <Badge tone="red">Failed</Badge>}</Td>
                            <Td>{r.reason || "—"}</Td><Td>{r.ip || "—"}</Td><Td>{fmtDate(r.createdAt)}</Td>
                          </>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
          {auditData && <Pagination page={auditData.page} pages={auditData.pages} total={auditData.total} onPage={setAuditPage} />}
        </div>
      )}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? "Edit staff" : "Add staff"}>
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="নাম *"><input className={inputCls} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
            <Field label="Email *"><input type="email" className={inputCls} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} disabled={!!editing} /></Field>
            <Field label={editing ? "নতুন password (খালি রাখলে পুরনো)" : "Password *"}>
              <input type="password" className={inputCls} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="new-password" />
            </Field>
            <Field label="Role">
              <select className={inputCls} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                {Object.entries(ROLE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </Field>
          </div>
          <CheckRow checked={form.active} onChange={(v) => setForm({ ...form, active: v })} label="Active (বন্ধ করলে login হবে না)" />
          <div className="flex gap-2">
            <Btn onClick={saveStaff} className="flex-1">{t("save")}</Btn>
            <Btn variant="outline" onClick={() => setFormOpen(false)}>বাতিল</Btn>
          </div>
        </div>
      </Modal>

      <Confirm
        open={!!confirmDel} title="Staff মুছে ফেলবেন?"
        body={`"${confirmDel?.name}" (${confirmDel?.email}) স্থায়ীভাবে মুছে যাবে।`}
        onCancel={() => setConfirmDel(null)}
        onConfirm={async () => { if (confirmDel) { try { await api.del(`/staff/${confirmDel._id}`); toast.push("মুছে গেছে"); void loadStaff(); } catch (e) { toast.push(e instanceof Error ? e.message : "হয়নি", "err"); } } setConfirmDel(null); }}
      />
    </div>
  );
}
