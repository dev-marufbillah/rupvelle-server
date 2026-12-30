"use client";

import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import { Copy, Download, EyeOff, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { api, bdt, downloadCsv, type Category, type Collection, type Paged, type Product, type Variant } from "./api";
import {
  Badge, Btn, Card, CheckRow, Confirm, Empty, Field, IconBtn, Modal, PageHead,
  Pagination, Spinner, Stars, Td, Th, inputCls, useToast,
} from "./ui";
import { useLang } from "./lang";
import Image from "next/image";

interface FormState {
  name: string; nameBn: string; sku: string; barcode: string; description: string;
  regularPrice: string; salePrice: string; costPrice: string;
  categoryId: string; subcategory: string; collectionId: string; brand: string;
  tags: string; images: string; video: string;
  status: string; publishedAt: string; lowStockThreshold: string;
  featured: boolean; newArrival: boolean; bestSeller: boolean; trending: boolean;
  variants: Variant[];
  seoTitle: string; seoDescription: string; seoKeywords: string;
}

const emptyForm = (): FormState => ({
  name: "", nameBn: "", sku: "", barcode: "", description: "",
  regularPrice: "", salePrice: "", costPrice: "",
  categoryId: "", subcategory: "", collectionId: "", brand: "RUPVELLE",
  tags: "", images: "", video: "",
  status: "draft", publishedAt: "", lowStockThreshold: "5",
  featured: false, newArrival: false, bestSeller: false, trending: false,
  variants: [{ size: "M", color: "", colorHex: "", fabric: "", material: "", sku: "", priceDelta: 0, stock: 0 }],
  seoTitle: "", seoDescription: "", seoKeywords: "",
});

function toForm(p: Product): FormState {
  return {
    name: p.name, nameBn: p.nameBn, sku: p.sku, barcode: p.barcode, description: p.description,
    regularPrice: String(p.regularPrice), salePrice: String(p.salePrice), costPrice: String(p.costPrice),
    categoryId: p.categoryId, subcategory: p.subcategory, collectionId: p.collectionId, brand: p.brand,
    tags: p.tags.join(", "), images: p.images.join("\n"), video: p.video,
    status: p.status, publishedAt: p.publishedAt ? p.publishedAt.slice(0, 10) : "",
    lowStockThreshold: String(p.lowStockThreshold),
    featured: p.featured, newArrival: p.newArrival, bestSeller: p.bestSeller, trending: p.trending,
    variants: p.variants.map((v) => ({ ...v })),
    seoTitle: p.seo?.title || "", seoDescription: p.seo?.description || "", seoKeywords: p.seo?.keywords || "",
  };
}

function totalStock(p: Product): number {
  return p.variants.reduce((s, v) => s + v.stock, 0);
}

function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", inQ = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (inQ) {
      if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else inQ = false; }
      else cell += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (ch !== "\r") cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const clean = rows.filter((r) => r.some((c) => c.trim()));
  if (clean.length < 2) return [];
  const head = clean[0]!.map((h) => h.replace(/^﻿/, "").trim());
  return clean.slice(1).map((r) => {
    const o: Record<string, string> = {};
    head.forEach((h, i) => { o[h] = (r[i] || "").trim(); });
    return o;
  });
}

export default function ProductsView() {
  const { t } = useLang();
  const toast = useToast();
  const [items, setItems] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState("");
  const [statusF, setStatusF] = useState("");
  const [catF, setCatF] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [categories, setCategories] = useState<Category[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm());
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string[] | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: "20", sort: "createdAt", dir: "desc" });
      if (q) params.set("q", q);
      if (statusF) params.set("status", statusF);
      if (catF) params.set("categoryId", catF);
      const data = await api.get<Paged<Product>>(`/products?${params}`);
      setItems(data.items); setTotal(data.total); setPages(data.pages);
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "লোড হয়নি", "err");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, statusF, catF]);

  useEffect(() => {
    api.get<{ items: Category[] }>("/categories").then((d) => setCategories(d.items)).catch(() => {});
    api.get<{ items: Collection[] }>("/collections").then((d) => setCollections(d.items)).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const catName = (id: string) => categories.find((c) => c._id === id)?.name || "—";

  const openCreate = () => { setEditing(null); setForm(emptyForm()); setFormOpen(true); };
  const openEdit = (p: Product) => { setEditing(p); setForm(toForm(p)); setFormOpen(true); };

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const save = async () => {
    if (!form.name.trim()) { toast.push("Product name দিন", "err"); return; }
    setSaving(true);
    const payload = {
      name: form.name.trim(), nameBn: form.nameBn, sku: form.sku, barcode: form.barcode,
      description: form.description,
      regularPrice: Number(form.regularPrice) || 0,
      salePrice: Number(form.salePrice) || Number(form.regularPrice) || 0,
      costPrice: Number(form.costPrice) || 0,
      categoryId: form.categoryId, subcategory: form.subcategory, collectionId: form.collectionId,
      brand: form.brand || "RUPVELLE",
      tags: form.tags.split(",").map((s) => s.trim()).filter(Boolean),
      images: form.images.split(/\n|,/).map((s) => s.trim()).filter(Boolean),
      video: form.video,
      status: form.status,
      publishedAt: form.publishedAt || undefined,
      lowStockThreshold: Number(form.lowStockThreshold) || 5,
      featured: form.featured, newArrival: form.newArrival, bestSeller: form.bestSeller, trending: form.trending,
      variants: form.variants,
      seo: { title: form.seoTitle, description: form.seoDescription, keywords: form.seoKeywords, slug: "" },
    };
    try {
      if (editing) await api.put(`/products/${editing._id}`, payload);
      else await api.post("/products", payload);
      toast.push(editing ? "Product আপডেট হয়েছে" : "Product তৈরি হয়েছে");
      setFormOpen(false);
      void load();
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "সেভ হয়নি", "err");
    } finally {
      setSaving(false);
    }
  };

  const bulk = async (action: string, ids: string[]) => {
    try {
      const r = await api.post<{ affected: number }>("/products/bulk", { action, ids });
      toast.push(`${r.affected}টি product-এ ${action} 적용 হয়েছে`);
      setSelected(new Set());
      void load();
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "ব্যর্থ হয়েছে", "err");
    }
  };

  const onImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const text = await file.text();
    const rows = parseCsv(text.replace(/^﻿/, ""));
    if (!rows.length) { toast.push("CSV-তে কোনো row পাওয়া যায়নি", "err"); return; }
    try {
      const r = await api.post<{ created: number; failed: number; errors: string[] }>("/products/import", { rows });
      toast.push(`Import: ${r.created} তৈরি, ${r.failed} ব্যর্থ${r.errors.length ? " — " + r.errors[0] : ""}`, r.failed ? "err" : "ok");
      void load();
    } catch (err) {
      toast.push(err instanceof Error ? err.message : "Import হয়নি", "err");
    }
  };

  const toggleSel = (id: string) =>
    setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const selectedIds = useMemo(() => [...selected], [selected]);

  return (
    <div>
      <PageHead
        title={t("products")}
        sub="Product, variant, price, stock, SEO — সব এখান থেকে। CSV import-এ নতুন product draft হিসেবে আসবে।"
        actions={
          <>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-maroon/25 px-4 py-2 text-xs font-bold uppercase tracking-[0.12em] text-maroon transition hover:border-gold hover:text-gold">
              <Upload className="h-4 w-4" aria-hidden="true" /> CSV Import
              <input type="file" accept=".csv,text/csv" className="hidden" onChange={onImportFile} />
            </label>
            <Btn variant="outline" onClick={() => downloadCsv("/api/admin/products/export", "rupvelle-products.csv")}>
              <Download className="h-4 w-4" aria-hidden="true" /> Export
            </Btn>
            <Btn onClick={openCreate}><Plus className="h-4 w-4" aria-hidden="true" /> New product</Btn>
          </>
        }
      />

      {/* Filters */}
      <div className="mb-4 flex flex-wrap gap-2">
        <input
          value={q} onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") { setPage(1); void load(); } }}
          placeholder="নাম, SKU, barcode খুঁজুন…"
          className={`${inputCls} max-w-xs rounded-full`}
        />
        <select value={statusF} onChange={(e) => { setStatusF(e.target.value); setPage(1); }} className="rounded-full border border-[#E7DECD] bg-white px-4 py-2 text-sm outline-none focus:border-gold">
          <option value="">সব status</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="scheduled">Scheduled</option>
        </select>
        <select value={catF} onChange={(e) => { setCatF(e.target.value); setPage(1); }} className="rounded-full border border-[#E7DECD] bg-white px-4 py-2 text-sm outline-none focus:border-gold">
          <option value="">সব category</option>
          {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
        </select>
        <Btn variant="outline" onClick={() => { setPage(1); void load(); }}>খুঁজুন</Btn>
      </div>

      {/* Bulk bar */}
      {selectedIds.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl bg-maroon px-4 py-3 text-ivory">
          <span className="text-xs font-bold uppercase tracking-[0.14em]">{selectedIds.length} selected</span>
          <Btn variant="gold" onClick={() => void bulk("publish", selectedIds)}>Publish</Btn>
          <Btn variant="gold" onClick={() => void bulk("draft", selectedIds)}>Draft</Btn>
          <Btn variant="gold" onClick={() => void bulk("feature", selectedIds)}>Feature</Btn>
          <Btn variant="gold" onClick={() => void bulk("duplicate", selectedIds)}>Duplicate</Btn>
          <Btn variant="danger" onClick={() => setConfirmDelete(selectedIds)}>Delete</Btn>
        </div>
      )}

      <Card className="overflow-hidden">
        {loading ? (
          <Spinner label="Products লোড হচ্ছে…" />
        ) : items.length === 0 ? (
          <Empty title="কোনো product নেই" sub="নতুন product যোগ করুন অথবা CSV import করুন।" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px]">
              <thead className="border-b border-[#E7DECD] bg-[#FBF8F1]">
                <tr>
                  <Th className="w-10"><span className="sr-only">Select</span></Th>
                  <Th>Product</Th>
                  <Th>Category</Th>
                  <Th>Price</Th>
                  <Th>Stock</Th>
                  <Th>Status</Th>
                  <Th>Rating</Th>
                  <Th>Actions</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7DECD]">
                {items.map((p) => {
                  const stock = totalStock(p);
                  const low = p.variants.some((v) => v.stock > 0 && v.stock <= p.lowStockThreshold);
                  return (
                    <tr key={p._id} className="transition hover:bg-[#FBF8F1]">
                      <Td>
                        <input type="checkbox" checked={selected.has(p._id)} onChange={() => toggleSel(p._id)} aria-label={`Select ${p.name}`} className="h-4 w-4 accent-[#7A1E2B]" />
                      </Td>
                      <Td>
                        <div className="flex items-center gap-3">
                          <div className="relative h-12 w-10 shrink-0 overflow-hidden rounded-md bg-[#0B2E21]">
                            {p.images[0] ? (
                              <Image src={p.images[0]} alt="" fill sizes="40px" className="object-contain p-0.5" unoptimized />
                            ) : (
                              <span className="flex h-full items-center justify-center text-[9px] font-bold text-ivory/60">RV</span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="max-w-[260px] truncate font-bold text-[#33251B]">{p.name}</p>
                            <p className="truncate text-xs text-charcoal/50">{p.sku || "—"} · {p.variants.length} variants</p>
                            <p className="mt-0.5 flex gap-1">
                              {p.featured && <Badge tone="gold">Featured</Badge>}
                              {p.newArrival && <Badge tone="green">New</Badge>}
                              {p.bestSeller && <Badge tone="maroon">Best</Badge>}
                              {p.trending && <Badge tone="amber">Trending</Badge>}
                            </p>
                          </div>
                        </div>
                      </Td>
                      <Td>{catName(p.categoryId)}{p.subcategory ? <span className="block text-xs text-charcoal/50">{p.subcategory}</span> : null}</Td>
                      <Td>
                        <b className="text-maroon">{bdt(p.salePrice)}</b>
                        {p.salePrice < p.regularPrice && <span className="ml-1.5 text-xs text-charcoal/45 line-through">{bdt(p.regularPrice)}</span>}
                      </Td>
                      <Td>
                        {stock <= 0 ? <Badge tone="red">{stock} · Out</Badge> : low ? <Badge tone="amber">{stock} · Low</Badge> : <Badge tone="green">{stock}</Badge>}
                      </Td>
                      <Td>
                        <Badge tone={p.status === "published" ? "green" : p.status === "scheduled" ? "amber" : "gray"}>{p.status}</Badge>
                      </Td>
                      <Td>
                        <span className="flex items-center gap-1.5">
                          <Stars value={p.ratingAvg} />
                          <span className="text-xs text-charcoal/50">({p.ratingCount})</span>
                        </span>
                      </Td>
                      <Td>
                        <div className="flex items-center gap-0.5">
                          <IconBtn label={`Edit ${p.name}`} onClick={() => openEdit(p)}><Pencil className="h-4 w-4" aria-hidden="true" /></IconBtn>
                          <IconBtn label={`Duplicate ${p.name}`} onClick={() => void bulk("duplicate", [p._id])}><Copy className="h-4 w-4" aria-hidden="true" /></IconBtn>
                          <IconBtn label={`Delete ${p.name}`} danger onClick={() => setConfirmDelete([p._id])}><Trash2 className="h-4 w-4" aria-hidden="true" /></IconBtn>
                        </div>
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Pagination page={page} pages={pages} total={total} onPage={setPage} />

      {/* Create/Edit modal */}
      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? "Edit product" : "New product"} wide>
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="নাম *"><input className={inputCls} value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="Product name" /></Field>
            <Field label="বাংলা নাম"><input className={inputCls} value={form.nameBn} onChange={(e) => set("nameBn", e.target.value)} /></Field>
            <Field label="SKU"><input className={inputCls} value={form.sku} onChange={(e) => set("sku", e.target.value)} /></Field>
            <Field label="Barcode"><input className={inputCls} value={form.barcode} onChange={(e) => set("barcode", e.target.value)} /></Field>
            <Field label="Regular price (৳)"><input type="number" min={0} step={10} className={inputCls} value={form.regularPrice} onChange={(e) => set("regularPrice", e.target.value)} /></Field>
            <Field label="Sale price (৳)"><input type="number" min={0} step={10} className={inputCls} value={form.salePrice} onChange={(e) => set("salePrice", e.target.value)} /></Field>
            <Field label="Cost price (৳)"><input type="number" min={0} step={10} className={inputCls} value={form.costPrice} onChange={(e) => set("costPrice", e.target.value)} /></Field>
            <Field label="Brand"><input className={inputCls} value={form.brand} onChange={(e) => set("brand", e.target.value)} /></Field>
            <Field label="Category">
              <select className={inputCls} value={form.categoryId} onChange={(e) => set("categoryId", e.target.value)}>
                <option value="">— কোনোটিই নয় —</option>
                {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Subcategory"><input className={inputCls} value={form.subcategory} onChange={(e) => set("subcategory", e.target.value)} placeholder="যেমন: Dresses" /></Field>
            <Field label="Collection">
              <select className={inputCls} value={form.collectionId} onChange={(e) => set("collectionId", e.target.value)}>
                <option value="">— কোনোটিই নয় —</option>
                {collections.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="Tags (কমা দিয়ে)"><input className={inputCls} value={form.tags} onChange={(e) => set("tags", e.target.value)} placeholder="women, satin, eid" /></Field>
            <Field label="Status">
              <select className={inputCls} value={form.status} onChange={(e) => set("status", e.target.value)}>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="scheduled">Scheduled</option>
              </select>
            </Field>
            <Field label="Publish date"><input type="date" className={inputCls} value={form.publishedAt} onChange={(e) => set("publishedAt", e.target.value)} /></Field>
            <Field label="Low stock threshold"><input type="number" min={0} className={inputCls} value={form.lowStockThreshold} onChange={(e) => set("lowStockThreshold", e.target.value)} /></Field>
            <Field label="Video URL"><input className={inputCls} value={form.video} onChange={(e) => set("video", e.target.value)} placeholder="https://…" /></Field>
          </div>
          <Field label="বিবরণ"><textarea rows={3} className={inputCls} value={form.description} onChange={(e) => set("description", e.target.value)} /></Field>
          <Field label="ছবির URL (প্রতি লাইনে একটি)">
            <textarea rows={3} className={inputCls} value={form.images} onChange={(e) => set("images", e.target.value)} placeholder={"https://…/dress-0.webp"} />
          </Field>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <CheckRow checked={form.featured} onChange={(v) => set("featured", v)} label="Featured" />
            <CheckRow checked={form.newArrival} onChange={(v) => set("newArrival", v)} label="New arrival" />
            <CheckRow checked={form.bestSeller} onChange={(v) => set("bestSeller", v)} label="Best seller" />
            <CheckRow checked={form.trending} onChange={(v) => set("trending", v)} label="Trending" />
          </div>

          {/* Variants */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-charcoal/60">Variants (size / color / stock)</h4>
              <Btn variant="outline" onClick={() => set("variants", [...form.variants, { size: "M", color: "", colorHex: "", fabric: "", material: "", sku: "", priceDelta: 0, stock: 0 }])}>
                <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Variant
              </Btn>
            </div>
            <div className="space-y-2">
              {form.variants.map((v, i) => (
                <div key={i} className="grid grid-cols-[repeat(3,1fr)_auto] items-end gap-2 rounded-xl border border-[#E7DECD] bg-white p-2.5 sm:grid-cols-[70px_1fr_90px_1fr_80px_auto]">
                  <Field label="Size"><input className={inputCls} value={v.size} onChange={(e) => set("variants", form.variants.map((x, j) => j === i ? { ...x, size: e.target.value } : x))} /></Field>
                  <Field label="Color"><input className={inputCls} value={v.color} onChange={(e) => set("variants", form.variants.map((x, j) => j === i ? { ...x, color: e.target.value } : x))} placeholder="Dusty Mauve" /></Field>
                  <Field label="Hex"><input className={inputCls} value={v.colorHex} onChange={(e) => set("variants", form.variants.map((x, j) => j === i ? { ...x, colorHex: e.target.value } : x))} placeholder="#A9717F" /></Field>
                  <Field label="Fabric"><input className={inputCls} value={v.fabric} onChange={(e) => set("variants", form.variants.map((x, j) => j === i ? { ...x, fabric: e.target.value } : x))} placeholder="Satin" /></Field>
                  <Field label="Stock"><input type="number" min={0} className={inputCls} value={v.stock} onChange={(e) => set("variants", form.variants.map((x, j) => j === i ? { ...x, stock: Number(e.target.value) || 0 } : x))} /></Field>
                  <IconBtn label="Remove variant" danger disabled={form.variants.length <= 1} onClick={() => set("variants", form.variants.filter((_, j) => j !== i))}>
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </IconBtn>
                </div>
              ))}
            </div>
            <p className="mt-1.5 flex items-center gap-1 text-xs text-charcoal/50"><EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> Variant SKU ও দামের পার্থক্য (price delta) list-এর বাইরে — দরকার হলে API দিয়ে সেট করা যাবে।</p>
          </div>

          {/* SEO */}
          <div className="space-y-3 rounded-xl border border-dashed border-[#E7DECD] p-3.5">
            <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-charcoal/60">SEO</h4>
            <Field label="Meta title"><input className={inputCls} value={form.seoTitle} onChange={(e) => set("seoTitle", e.target.value)} /></Field>
            <Field label="Meta description"><textarea rows={2} className={inputCls} value={form.seoDescription} onChange={(e) => set("seoDescription", e.target.value)} /></Field>
            <Field label="Keywords"><input className={inputCls} value={form.seoKeywords} onChange={(e) => set("seoKeywords", e.target.value)} /></Field>
          </div>

          <div className="flex gap-2 pt-1">
            <Btn onClick={save} disabled={saving} className="flex-1">{saving ? "সেভ হচ্ছে…" : t("save")}</Btn>
            <Btn variant="outline" onClick={() => setFormOpen(false)}>বাতিল</Btn>
          </div>
        </div>
      </Modal>

      <Confirm
        open={!!confirmDelete}
        title="Product মুছে ফেলবেন?"
        body={`${confirmDelete?.length || 0}টি product স্থায়ীভাবে মুছে যাবে। এই কাজ ফেরত নেওয়া যাবে না।`}
        confirmLabel="হ্যাঁ, মুছে ফেলুন"
        onCancel={() => setConfirmDelete(null)}
        onConfirm={async () => {
          if (confirmDelete) await bulk("delete", confirmDelete);
          setConfirmDelete(null);
        }}
      />
    </div>
  );
}
