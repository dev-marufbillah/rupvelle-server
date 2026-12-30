"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

/** UI language (বাংলা / English) for the admin shell + navigation. */

export type Lang = "bn" | "en";

const DICT: Record<string, { bn: string; en: string }> = {
  dashboard: { bn: "ড্যাশবোর্ড", en: "Dashboard" },
  products: { bn: "পণ্য", en: "Products" },
  categories: { bn: "ক্যাটাগরি", en: "Categories" },
  collections: { bn: "কালেকশন", en: "Collections" },
  inventory: { bn: "ইনভেন্টরি", en: "Inventory" },
  media: { bn: "মিডিয়া লাইব্রেরি", en: "Media Library" },
  orders: { bn: "অর্ডার", en: "Orders" },
  returns: { bn: "রিটার্ন ও রিফান্ড", en: "Returns & Refunds" },
  coupons: { bn: "কুপন ও মার্কেটিং", en: "Coupons & Marketing" },
  reports: { bn: "রিপোর্ট", en: "Reports" },
  customers: { bn: "গ্রাহক", en: "Customers" },
  reviews: { bn: "রিভিউ", en: "Reviews" },
  support: { bn: "সাপোর্ট টিকিট", en: "Support Tickets" },
  content: { bn: "কন্টেন্ট (CMS)", en: "Content (CMS)" },
  notifications: { bn: "নোটিফিকেশন", en: "Notifications" },
  staff: { bn: "স্টাফ ও রোল", en: "Staff & Roles" },
  settings: { bn: "সেটিংস", en: "Settings" },
  system: { bn: "সিস্টেম ও অডিট", en: "System & Audit" },
  overview: { bn: "সারসংক্ষেপ", en: "Overview" },
  catalog: { bn: "ক্যাটালগ", en: "Catalog" },
  sales: { bn: "বিক্রয়", en: "Sales" },
  people: { bn: "মানুষ", en: "People" },
  save: { bn: "সেভ করুন", en: "Save" },
  cancel: { bn: "বাতিল", en: "Cancel" },
  add: { bn: "যোগ করুন", en: "Add" },
  edit: { bn: "এডিট", en: "Edit" },
  delete: { bn: "মুছুন", en: "Delete" },
  search: { bn: "খুঁজুন…", en: "Search…" },
  actions: { bn: "অ্যাকশন", en: "Actions" },
  logout: { bn: "লগআউট", en: "Logout" },
  viewSite: { bn: "ওয়েবসাইট দেখুন", en: "View site" },
  loading: { bn: "লোড হচ্ছে…", en: "Loading…" },
};

interface LangCtx {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string) => string;
}

const Ctx = createContext<LangCtx>({ lang: "bn", setLang: () => {}, t: (k) => k });

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("bn");
  useEffect(() => {
    const saved = window.localStorage.getItem("rv-admin-lang");
    if (saved === "en" || saved === "bn") setLangState(saved);
  }, []);
  const setLang = (l: Lang) => {
    setLangState(l);
    try { window.localStorage.setItem("rv-admin-lang", l); } catch { /* ignore */ }
  };
  const t = (key: string) => DICT[key]?.[lang] || key;
  return <Ctx.Provider value={{ lang, setLang, t }}>{children}</Ctx.Provider>;
}

export function useLang() {
  return useContext(Ctx);
}
