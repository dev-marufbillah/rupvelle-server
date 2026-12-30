"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import {
  BarChart3, Bell, Boxes, ChevronDown, ChevronLeft, ChevronRight, FileText,
  FolderTree, Globe, Image as ImageIcon, Layers, LayoutDashboard, LifeBuoy,
  LogOut, Menu, Package, RotateCcw, Search, Settings as SettingsIcon,
  ShieldCheck, ShoppingBag, Star, Store, TicketPercent, UserCog, Users, X,
} from "lucide-react";
import { api, type AdminNotification, type SessionAdmin } from "./api";
import { useLang } from "./lang";
import { Badge, Btn, Spinner } from "./ui";
import DashboardView from "./DashboardView";
import ProductsView from "./ProductsView";
import CatalogView from "./CatalogView";
import OrdersView from "./OrdersView";
import CustomersView from "./CustomersView";
import InventoryView from "./InventoryView";
import MarketingView from "./MarketingView";
import ReviewsView from "./ReviewsView";
import ReturnsView from "./ReturnsView";
import MediaView from "./MediaView";
import ContentView from "./ContentView";
import SupportView from "./SupportView";
import ReportsView from "./ReportsView";
import SettingsView from "./SettingsView";
import SystemView from "./SystemView";
import NotificationsView from "./NotificationsView";

type ViewKey =
  | "dashboard" | "products" | "catalog" | "inventory" | "media"
  | "orders" | "returns" | "marketing" | "reports"
  | "customers" | "reviews" | "support"
  | "content" | "notifications"
  | "system" | "settings";

interface NavItem { key: ViewKey; labelKey: string; icon: typeof LayoutDashboard; tab?: string }
interface NavGroup { titleKey: string; items: NavItem[] }

const NAV: NavGroup[] = [
  {
    titleKey: "overview",
    items: [{ key: "dashboard", labelKey: "dashboard", icon: LayoutDashboard }],
  },
  {
    titleKey: "catalog",
    items: [
      { key: "products", labelKey: "products", icon: Package },
      { key: "catalog", labelKey: "categories", icon: FolderTree, tab: "categories" },
      { key: "catalog", labelKey: "collections", icon: Layers, tab: "collections" },
      { key: "inventory", labelKey: "inventory", icon: Boxes },
      { key: "media", labelKey: "media", icon: ImageIcon },
    ],
  },
  {
    titleKey: "sales",
    items: [
      { key: "orders", labelKey: "orders", icon: ShoppingBag },
      { key: "returns", labelKey: "returns", icon: RotateCcw },
      { key: "marketing", labelKey: "coupons", icon: TicketPercent },
      { key: "reports", labelKey: "reports", icon: BarChart3 },
    ],
  },
  {
    titleKey: "people",
    items: [
      { key: "customers", labelKey: "customers", icon: Users },
      { key: "reviews", labelKey: "reviews", icon: Star },
      { key: "support", labelKey: "support", icon: LifeBuoy },
    ],
  },
  {
    titleKey: "content",
    items: [
      { key: "content", labelKey: "content", icon: FileText },
      { key: "notifications", labelKey: "notifications", icon: Bell },
    ],
  },
  {
    titleKey: "system",
    items: [
      { key: "system", labelKey: "staff", icon: UserCog, tab: "staff" },
      { key: "settings", labelKey: "settings", icon: SettingsIcon },
      { key: "system", labelKey: "system", icon: ShieldCheck, tab: "overview" },
    ],
  },
];

function LogoLockup({ compact = false, dark = false }: { compact?: boolean; dark?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 shrink-0 rotate-45 items-center justify-center rounded-[6px] border border-gold/70">
        <span className="-rotate-45 font-display text-lg font-bold leading-none text-gold">R</span>
      </span>
      {!compact && (
        <span className="leading-none">
          <span className={`block font-display text-[17px] font-semibold tracking-[0.18em] ${dark ? "text-[#33251B]" : "text-[#F7F3EA]"}`}>RUPVELLE</span>
          <span className="mt-0.5 block text-[8px] font-bold uppercase tracking-[0.3em] text-gold/80">Wear your grace</span>
        </span>
      )}
    </div>
  );
}

const CLIENT_URL = "https://rupvelle.vercel.app";

export default function AdminShell() {
  const { lang, setLang, t } = useLang();
  const [admin, setAdmin] = useState<SessionAdmin | null>(null);
  const [checking, setChecking] = useState(true);
  const [view, setView] = useState<ViewKey>("dashboard");
  const [catalogTab, setCatalogTab] = useState<"categories" | "collections">("categories");
  const [systemTab, setSystemTab] = useState<"overview" | "staff" | "audit">("overview");
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [bellOpen, setBellOpen] = useState(false);
  const [notifs, setNotifs] = useState<AdminNotification[]>([]);
  const [profileOpen, setProfileOpen] = useState(false);
  const [dbMode, setDbMode] = useState<string>("");
  const [searchQ, setSearchQ] = useState("");
  const [searchResults, setSearchResults] = useState<{
    products: { _id: string; name: string }[];
    orders: { _id: string; orderNo: string }[];
    customers: { _id: string; name: string }[];
  } | null>(null);
  const searchTimer = useRef<number | null>(null);
  const bellRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const loadUnread = useCallback(async () => {
    try {
      const d = await api.get<{ items: AdminNotification[]; unread: number }>("/notifications?unread=1");
      setUnread(d.unread);
      setNotifs(d.items.slice(0, 8));
    } catch { /* logged out */ }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const d = await api.get<{ admin: SessionAdmin }>("/auth");
        setAdmin(d.admin);
      } catch { /* not logged in */ }
      finally { setChecking(false); }
    })();
  }, []);

  useEffect(() => {
    if (!admin) return;
    void loadUnread();
    const iv = window.setInterval(() => void loadUnread(), 30000);
    api.get<{ dbMode: string }>("/system").then((d) => setDbMode(d.dbMode)).catch(() => {});
    return () => window.clearInterval(iv);
  }, [admin, loadUnread]);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(e.target as Node)) setBellOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const navigate = (item: NavItem) => {
    if (item.key === "catalog" && item.tab) setCatalogTab(item.tab as "categories" | "collections");
    if (item.key === "system" && item.tab) setSystemTab(item.tab as "overview" | "staff" | "audit");
    setView(item.key);
    setDrawerOpen(false);
    window.scrollTo({ top: 0 });
  };

  const go = (v: string) => { setView(v as ViewKey); window.scrollTo({ top: 0 }); };

  const logout = async () => {
    await api.del("/auth").catch(() => {});
    setAdmin(null);
  };

  const onSearch = (value: string) => {
    setSearchQ(value);
    if (searchTimer.current) window.clearTimeout(searchTimer.current);
    if (value.trim().length < 1) { setSearchResults(null); return; }
    searchTimer.current = window.setTimeout(async () => {
      try {
        const d = await api.get<NonNullable<typeof searchResults>>(`/search?q=${encodeURIComponent(value.trim())}`);
        setSearchResults(d);
      } catch { setSearchResults(null); }
    }, 300);
  };

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B2E21]">
        <Spinner label="RUPVELLE Admin…" />
      </div>
    );
  }

  if (!admin) return <LoginScreen onLogin={setAdmin} />;

  const sidebarBody = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-4 pb-2 pt-4">
        <LogoLockup compact={collapsed} />
      </div>
      <nav aria-label="Admin" className="mt-2 flex-1 space-y-4 overflow-y-auto px-3 pb-4">
        {NAV.map((group) => (
          <div key={group.titleKey}>
            {!collapsed && (
              <p className="px-2 pb-1.5 text-[10px] font-bold uppercase tracking-[0.22em] text-gold/70">{t(group.titleKey)}</p>
            )}
            <ul className="space-y-1">
              {group.items.map((item, idx) => {
                const active = view === item.key && !(item.tab === "collections" && catalogTab !== "collections") && !(item.key === "catalog" && item.tab === "categories" && catalogTab !== "categories") && !(item.key === "system" && item.tab && systemTab !== item.tab);
                const Icon = item.icon;
                return (
                  <li key={item.labelKey + idx}>
                    <button
                      type="button" onClick={() => navigate(item)}
                      aria-current={active ? "page" : undefined}
                      title={collapsed ? t(item.labelKey) : undefined}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                        active ? "bg-gold text-maroon shadow" : "text-[#F7F3EA]/75 hover:bg-white/10 hover:text-white"
                      } ${collapsed ? "justify-center px-0" : ""}`}
                    >
                      <Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
                      {!collapsed && <span className="truncate">{t(item.labelKey)}</span>}
                      {!collapsed && item.key === "notifications" && unread > 0 && (
                        <span className="ml-auto rounded-full bg-[#A31621] px-2 py-0.5 text-[10px] font-bold text-white">{unread}</span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="space-y-1 border-t border-white/10 px-3 py-3">
        <a href={CLIENT_URL} target="_blank" rel="noreferrer" title={collapsed ? t("viewSite") : undefined}
          className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-[#F7F3EA]/75 transition hover:bg-white/10 hover:text-white ${collapsed ? "justify-center px-0" : ""}`}>
          <Store className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
          {!collapsed && t("viewSite")}
        </a>
        <button type="button" onClick={logout} title={collapsed ? t("logout") : undefined}
          className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-[#F7F3EA]/75 transition hover:bg-white/10 hover:text-white ${collapsed ? "justify-center px-0" : ""}`}>
          <LogOut className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
          {!collapsed && t("logout")}
        </button>
      </div>
    </div>
  );

  const hasResults = searchResults && (searchResults.products.length + searchResults.orders.length + searchResults.customers.length > 0);

  return (
    <div className="min-h-screen bg-[#F8F5EF] text-charcoal">
      {/* Desktop sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-40 hidden bg-maroon text-[#F7F3EA] transition-all duration-200 lg:block ${collapsed ? "w-[76px]" : "w-64"}`}>
        {sidebarBody}
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          aria-label={collapsed ? "Sidebar খুলুন" : "Sidebar সংকুচিত করুন"}
          className="absolute -right-3 top-24 z-50 flex h-7 w-7 items-center justify-center rounded-full border border-gold/60 bg-maroon text-gold shadow-lg transition hover:bg-gold hover:text-maroon"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" aria-hidden="true" /> : <ChevronLeft className="h-4 w-4" aria-hidden="true" />}
        </button>
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setDrawerOpen(false)} aria-hidden="true" />
          <aside className="absolute inset-y-0 left-0 w-72 bg-maroon text-[#F7F3EA] shadow-2xl">
            <button type="button" onClick={() => setDrawerOpen(false)} aria-label="বন্ধ করুন" className="absolute right-3 top-3 z-10 rounded-full p-1.5 text-[#F7F3EA]/80 hover:bg-white/10">
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            {sidebarBody}
          </aside>
        </div>
      )}

      {/* Main column */}
      <div className={`transition-all duration-200 ${collapsed ? "lg:pl-[76px]" : "lg:pl-64"}`}>
        {/* Topbar */}
        <header className="sticky top-0 z-30 border-b border-[#E7DECD] bg-[#FBF8F1]/92 backdrop-blur">
          <div className="flex items-center gap-2 px-4 py-3 sm:px-6">
            <button type="button" onClick={() => setDrawerOpen(true)} aria-label="Menu খুলুন" className="rounded-full p-2 text-maroon hover:bg-black/5 lg:hidden">
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            {/* Global search */}
            <div className="relative min-w-0 flex-1 sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal/40" aria-hidden="true" />
              <input
                value={searchQ} onChange={(e) => onSearch(e.target.value)}
                placeholder={t("search") + " product, order, customer…"}
                className="w-full rounded-full border border-[#E7DECD] bg-white py-2 pl-10 pr-4 text-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/25"
                aria-label="Global search"
              />
              {searchQ.trim() && (
                <div className="absolute inset-x-0 top-full z-50 mt-2 max-h-80 overflow-y-auto rounded-2xl border border-[#E7DECD] bg-white p-2 shadow-2xl">
                  {hasResults ? (
                    <>
                      {searchResults!.products.length > 0 && (
                        <div className="py-1">
                          <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-charcoal/45">Products</p>
                          {searchResults!.products.map((p) => (
                            <button key={p._id} type="button" onClick={() => { go("products"); setSearchQ(""); setSearchResults(null); }} className="block w-full rounded-lg px-2 py-1.5 text-left text-sm hover:bg-beige/60">
                              {p.name}
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults!.orders.length > 0 && (
                        <div className="py-1">
                          <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-charcoal/45">Orders</p>
                          {searchResults!.orders.map((o) => (
                            <button key={o._id} type="button" onClick={() => { go("orders"); setSearchQ(""); setSearchResults(null); }} className="block w-full rounded-lg px-2 py-1.5 text-left text-sm hover:bg-beige/60">
                              {o.orderNo}
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults!.customers.length > 0 && (
                        <div className="py-1">
                          <p className="px-2 pb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-charcoal/45">Customers</p>
                          {searchResults!.customers.map((c) => (
                            <button key={c._id} type="button" onClick={() => { go("customers"); setSearchQ(""); setSearchResults(null); }} className="block w-full rounded-lg px-2 py-1.5 text-left text-sm hover:bg-beige/60">
                              {c.name}
                            </button>
                          ))}
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="px-3 py-2 text-sm text-charcoal/55">কিছু পাওয়া যায়নি</p>
                  )}
                </div>
              )}
            </div>

            <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
              {dbMode && (
                <span className={`hidden rounded-full px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.12em] md:inline-flex ${dbMode === "memory-demo" ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}
                  title={dbMode === "memory-demo" ? "Demo in-memory MongoDB — production-এ MONGODB_URI সেট করুন" : "MongoDB connected"}>
                  {dbMode === "memory-demo" ? "Demo DB" : "MongoDB"}
                </span>
              )}

              {/* Language */}
              <button
                type="button"
                onClick={() => setLang(lang === "bn" ? "en" : "bn")}
                aria-label="ভাষা বদলান / Switch language"
                className="inline-flex items-center gap-1.5 rounded-full border border-maroon/25 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.1em] text-maroon transition hover:border-gold hover:text-gold"
              >
                <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                {lang === "bn" ? "EN" : "বাং"}
              </button>

              {/* Notifications bell */}
              <div className="relative" ref={bellRef}>
                <button
                  type="button" onClick={() => { setBellOpen(!bellOpen); void loadUnread(); }}
                  aria-label="Notifications" aria-expanded={bellOpen}
                  className="relative rounded-full border border-maroon/25 p-2 text-maroon transition hover:border-gold hover:text-gold"
                >
                  <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
                  {unread > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#A31621] px-1 text-[10px] font-bold text-white">{unread}</span>
                  )}
                </button>
                {bellOpen && (
                  <div className="absolute right-0 top-full z-50 mt-2 w-[min(90vw,340px)] overflow-hidden rounded-2xl border border-[#E7DECD] bg-white shadow-2xl">
                    <div className="flex items-center justify-between border-b border-[#E7DECD] px-4 py-3">
                      <b className="text-sm text-[#33251B]">Notifications</b>
                      <button type="button" onClick={() => { go("notifications"); setBellOpen(false); }} className="text-xs font-bold uppercase tracking-[0.12em] text-maroon hover:text-gold">সব দেখুন</button>
                    </div>
                    {notifs.length === 0 ? (
                      <p className="px-4 py-6 text-center text-sm text-charcoal/55">নতুন notification নেই</p>
                    ) : (
                      <ul className="max-h-72 divide-y divide-[#E7DECD] overflow-y-auto">
                        {notifs.map((n) => (
                          <li key={n._id} className="px-4 py-3">
                            <p className="flex items-center gap-2 text-sm font-bold text-[#33251B]">{n.title} <Badge tone="gold">New</Badge></p>
                            {n.body && <p className="mt-0.5 text-xs text-charcoal/60">{n.body}</p>}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              {/* Profile */}
              <div className="relative" ref={profileRef}>
                <button
                  type="button" onClick={() => setProfileOpen(!profileOpen)} aria-expanded={profileOpen}
                  className="flex items-center gap-2 rounded-full border border-maroon/25 py-1.5 pl-1.5 pr-3 transition hover:border-gold"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-maroon text-sm font-bold text-gold">
                    {admin.name.trim().charAt(0).toUpperCase()}
                  </span>
                  <span className="hidden text-left leading-none sm:block">
                    <span className="block max-w-[110px] truncate text-[13px] font-bold text-[#33251B]">{admin.name}</span>
                    <span className="block text-[10px] font-bold uppercase tracking-[0.12em] text-charcoal/50">{admin.role.replace("_", " ")}</span>
                  </span>
                  <ChevronDown className="hidden h-3.5 w-3.5 text-charcoal/50 sm:block" aria-hidden="true" />
                </button>
                {profileOpen && (
                  <div className="absolute right-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-2xl border border-[#E7DECD] bg-white py-2 shadow-2xl">
                    <div className="border-b border-[#E7DECD] px-4 pb-2.5 pt-1">
                      <p className="truncate text-sm font-bold text-[#33251B]">{admin.name}</p>
                      <p className="truncate text-xs text-charcoal/55">{admin.email}</p>
                      <p className="mt-1"><Badge tone="maroon">{admin.role.replace("_", " ")}</Badge></p>
                    </div>
                    <button type="button" onClick={() => { go("settings"); setProfileOpen(false); }} className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm font-semibold text-charcoal/75 hover:bg-beige/60">
                      <SettingsIcon className="h-4 w-4" aria-hidden="true" /> Settings
                    </button>
                    <button type="button" onClick={logout} className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm font-semibold text-[#A31621] hover:bg-red-50">
                      <LogOut className="h-4 w-4" aria-hidden="true" /> {t("logout")}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] p-4 sm:p-6 lg:p-8">
          {view === "dashboard" && <DashboardView go={go} />}
          {view === "products" && <ProductsView />}
          {view === "catalog" && <CatalogView key={catalogTab} initialTab={catalogTab} />}
          {view === "inventory" && <InventoryView />}
          {view === "media" && <MediaView />}
          {view === "orders" && <OrdersView />}
          {view === "returns" && <ReturnsView />}
          {view === "marketing" && <MarketingView />}
          {view === "reports" && <ReportsView />}
          {view === "customers" && <CustomersView />}
          {view === "reviews" && <ReviewsView />}
          {view === "support" && <SupportView />}
          {view === "content" && <ContentView />}
          {view === "notifications" && <NotificationsView onReadChange={() => void loadUnread()} />}
          {view === "system" && <SystemView key={systemTab} initialTab={systemTab} />}
          {view === "settings" && <SettingsView />}
        </main>
      </div>
    </div>
  );
}

function LoginScreen({ onLogin }: { onLogin: (a: SessionAdmin) => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const d = await api.post<{ admin: SessionAdmin }>("/auth", { email, password });
      onLogin(d.admin);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login হয়নি");
    } finally { setBusy(false); }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#0B2E21] px-4 py-10">
      <div className="w-full max-w-[400px] rounded-2xl bg-[#FBF8F1] p-8 shadow-2xl">
        <div className="flex flex-col items-center">
          <LogoLockup dark />
        </div>
        <h1 className="font-display mt-5 text-center text-3xl font-semibold text-[#33251B]">Admin</h1>
        <p className="mt-1 text-center text-sm text-charcoal/60">এক login দিয়ে পুরো RUPVELLE business পরিচালনা করুন।</p>
        <form onSubmit={submit} className="mt-6 space-y-3">
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold uppercase tracking-[0.14em] text-charcoal/55">Email</span>
            <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required
              className="w-full rounded-lg border border-[#E7DECD] bg-white px-3 py-2.5 text-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/25" placeholder="admin@rupvelle.com" />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold uppercase tracking-[0.14em] text-charcoal/55">Password</span>
            <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required
              className="w-full rounded-lg border border-[#E7DECD] bg-white px-3 py-2.5 text-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/25" placeholder="••••••••••" />
          </label>
          {error && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-[#A31621]">{error}</p>
          )}
          <Btn type="submit" disabled={busy} className="w-full py-3">{busy ? "লগইন হচ্ছে…" : "Login"}</Btn>
        </form>
        <p className="mt-4 rounded-lg bg-beige/70 px-3 py-2.5 text-center text-xs leading-relaxed text-charcoal/70">
          Demo seed access — <b>admin@rupvelle.com</b> / <b>rupvelle2026</b><br />
          <span className="text-charcoal/50">Production-এ ADMIN_EMAIL / ADMIN_PASSWORD env দিয়ে বদলে নিন।</span>
        </p>
        <p className="mt-3 text-center text-[11px] text-charcoal/45">ভুল password দিলে login history-তে record হয়।</p>
      </div>
    </main>
  );
}
