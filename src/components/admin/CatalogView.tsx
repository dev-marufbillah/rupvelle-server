"use client";

import { useEffect, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import {
  api, type Category, type Collection, type Product,
} from "./api";
import {
  Badge, Btn, Card, CheckRow, Confirm, Empty, Field, IconBtn, Modal,
  PageHead, Spinner, Td, Th, Toggle, inputCls, useToast,
} from "./ui";
import { useLang } from "./lang";

type Tab = "categories" | "collections";

export default function CatalogView({ initialTab = "categories" }: { initialTab?: "categories" | "collections" }) {
  const { t } = useLang();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>(initialTab);
  const [categories, setCategories] = useState<Category[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const [catFormOpen, setCatFormOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [catForm, setCatForm] = useState({
    name: "", nameBn: "", parentId: "", audience: "unisex", sortOrder: "0",
    description: "", image: "", banner: "", active: true,
    seoTitle: "", seoDescription: "", seoKeywords: "",
  });
  const [confirmCat, setConfirmCat] = useState<Category | null>(null);

  const [colFormOpen, setColFormOpen] = useState(false);
  const [editingCol, setEditingCol] = useState<Collection | null>(null);
  const [colForm, setColForm] = useState({
    name: "", description: "", coverImage: "", type: "collection", season: "",
    scheduledFrom: "", scheduledTo: "", active: true, productIds: [] as string[],
  });
  const [confirmCol, setConfirmCol] = useState<Collection | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [cats, cols] = await Promise.all([
        api.get<{ items: Category[] }>("/categories"),
        api.get<{ items: Collection[] }>("/collections"),
      ]);
      setCategories(cats.items);
      setCollections(cols.items);
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "লোড হয়নি", "err");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    api.get<{ items: Product[] }>("/products?limit=200&sort=createdAt&dir=asc")
      .then((d) => setProducts(d.items))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const parents = categories.filter((c) => !c.parentId);
  const sale = async (fn: () => Promise<unknown>, msg: string) => {
    try { await fn(); toast.push(msg); void load(); }
    catch (e) { toast.push(e instanceof Error ? e.message : "হয়নি", "err"); }
  };

  const saveCategory = () =>
    sale(async () => {
      const payload = {
        name: catForm.name, nameBn: catForm.nameBn,
        parentId: catForm.parentId || null,
        audience: catForm.audience, sortOrder: Number(catForm.sortOrder) || 0,
        description: catForm.description, image: catForm.image, banner: catForm.banner,
        active: catForm.active,
        seo: { title: catForm.seoTitle, description: catForm.seoDescription, keywords: catForm.seoKeywords },
      };
      if (editingCat) await api.put(`/categories/${editingCat._id}`, payload);
      else await api.post("/categories", payload);
      setCatFormOpen(false);
    }, "Category সেভ হয়েছে");

  const saveCollection = () =>
    sale(async () => {
      const payload = {
        name: colForm.name, description: colForm.description, coverImage: colForm.coverImage,
        type: colForm.type, season: colForm.season,
        scheduledFrom: colForm.scheduledFrom || undefined,
        scheduledTo: colForm.scheduledTo || undefined,
        active: colForm.active, productIds: colForm.productIds,
      };
      if (editingCol) await api.put(`/collections/${editingCol._id}`, payload);
      else await api.post("/collections", payload);
      setColFormOpen(false);
    }, "Collection সেভ হয়েছে");

  const toggleProduct = (id: string) =>
    setColForm((f) => ({
      ...f,
      productIds: f.productIds.includes(id) ? f.productIds.filter((x) => x !== id) : [...f.productIds, id],
    }));

  return (
    <div>
      <PageHead
        title={t("catalog")}
        sub="Category ও Collection — storefront-এর rail গুলো এখান থেকেই আসে।"
        actions={
          tab === "categories" ? (
            <Btn onClick={() => { setEditingCat(null); setCatForm({ name: "", nameBn: "", parentId: "", audience: "unisex", sortOrder: "0", description: "", image: "", banner: "", active: true, seoTitle: "", seoDescription: "", seoKeywords: "" }); setCatFormOpen(true); }}>
              <Plus className="h-4 w-4" aria-hidden="true" /> Category
            </Btn>
          ) : (
            <Btn onClick={() => { setEditingCol(null); setColForm({ name: "", description: "", coverImage: "", type: "collection", season: "", scheduledFrom: "", scheduledTo: "", active: true, productIds: [] }); setColFormOpen(true); }}>
              <Plus className="h-4 w-4" aria-hidden="true" /> Collection
            </Btn>
          )
        }
      />

      <div className="mb-4 inline-flex rounded-full border border-[#E7DECD] bg-white p-1 shadow-sm">
        {(["categories", "collections"] as Tab[]).map((tb) => (
          <button
            key={tb} type="button" onClick={() => setTab(tb)}
            className={`rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-[0.12em] transition ${tab === tb ? "bg-maroon text-ivory" : "text-maroon hover:text-gold"}`}
          >
            {tb === "categories" ? t("categories") : t("collections")}
          </button>
        ))}
      </div>

      {loading ? <Spinner /> : tab === "categories" ? (
        categories.length === 0 ? (
          <Card><Empty title="কোনো category নেই" sub="প্রথম category তৈরি করুন।" /></Card>
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px]">
                <thead className="border-b border-[#E7DECD] bg-[#FBF8F1]">
                  <tr><Th>Category</Th><Th>Audience</Th><Th>Slug</Th><Th>Sort</Th><Th>Status</Th><Th>Actions</Th></tr>
                </thead>
                <tbody className="divide-y divide-[#E7DECD]">
                  {parents.flatMap((p) => {
                    const kids = categories.filter((c) => c.parentId === p._id);
                    const rows = [p, ...kids];
                    return rows.map((c) => (
                      <tr key={c._id} className="transition hover:bg-[#FBF8F1]">
                        <Td>
                          <span className={c.parentId ? "pl-6 text-charcoal/70" : "font-bold text-[#33251B]"}>{c.name}</span>
                          {c.nameBn && <span className="ml-2 text-xs text-charcoal/45">{c.nameBn}</span>}
                        </Td>
                        <Td><Badge tone="gold">{c.audience}</Badge></Td>
                        <Td><span className="text-xs text-charcoal/55">{c.slug}</span></Td>
                        <Td>{c.sortOrder}</Td>
                        <Td>{c.active ? <Badge tone="green">Active</Badge> : <Badge tone="gray">Inactive</Badge>}</Td>
                        <Td>
                          <div className="flex gap-0.5">
                            <IconBtn label={`Edit ${c.name}`} onClick={() => {
                              setEditingCat(c);
                              setCatForm({ name: c.name, nameBn: c.nameBn, parentId: c.parentId || "", audience: c.audience, sortOrder: String(c.sortOrder), description: c.description, image: c.image, banner: c.banner, active: c.active, seoTitle: c.seo?.title || "", seoDescription: c.seo?.description || "", seoKeywords: c.seo?.keywords || "" });
                              setCatFormOpen(true);
                            }}><Pencil className="h-4 w-4" aria-hidden="true" /></IconBtn>
                            <IconBtn label={`Delete ${c.name}`} danger onClick={() => setConfirmCat(c)}><Trash2 className="h-4 w-4" aria-hidden="true" /></IconBtn>
                          </div>
                        </Td>
                      </tr>
                    ));
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        )
      ) : collections.length === 0 ? (
        <Card><Empty title="কোনো collection নেই" sub="নতুন collection তৈরি করে product assign করুন।" /></Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {collections.map((col) => (
            <Card key={col._id} className="p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="font-display truncate text-xl font-semibold text-[#33251B]">{col.name}</h3>
                  <p className="truncate text-xs text-charcoal/50">{col.slug} · {col.type}{col.season ? " · " + col.season : ""}</p>
                </div>
                <div className="flex shrink-0 gap-0.5">
                  <IconBtn label={`Edit ${col.name}`} onClick={() => {
                    setEditingCol(col);
                    setColForm({ name: col.name, description: col.description, coverImage: col.coverImage, type: col.type, season: col.season, scheduledFrom: col.scheduledFrom?.slice(0, 10) || "", scheduledTo: col.scheduledTo?.slice(0, 10) || "", active: col.active, productIds: [...col.productIds] });
                    setColFormOpen(true);
                  }}><Pencil className="h-4 w-4" aria-hidden="true" /></IconBtn>
                  <IconBtn label={`Delete ${col.name}`} danger onClick={() => setConfirmCol(col)}><Trash2 className="h-4 w-4" aria-hidden="true" /></IconBtn>
                </div>
              </div>
              <p className="mt-2 line-clamp-2 text-sm text-charcoal/60">{col.description || "—"}</p>
              <div className="mt-3 flex items-center gap-2">
                <Badge tone="gold">{col.productIds.length} products</Badge>
                {col.active ? <Badge tone="green">Active</Badge> : <Badge tone="gray">Inactive</Badge>}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Category modal */}
      <Modal open={catFormOpen} onClose={() => setCatFormOpen(false)} title={editingCat ? "Edit category" : "New category"}>
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="নাম *"><input className={inputCls} value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} /></Field>
            <Field label="বাংলা নাম"><input className={inputCls} value={catForm.nameBn} onChange={(e) => setCatForm({ ...catForm, nameBn: e.target.value })} /></Field>
            <Field label="Parent category">
              <select className={inputCls} value={catForm.parentId} onChange={(e) => setCatForm({ ...catForm, parentId: e.target.value })}>
                <option value="">— Main category —</option>
                {categories.filter((c) => !c.parentId && c._id !== editingCat?._id).map((c) => (
                  <option key={c._id} value={c._id}>{c.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Audience">
              <select className={inputCls} value={catForm.audience} onChange={(e) => setCatForm({ ...catForm, audience: e.target.value })}>
                <option value="women">Women</option>
                <option value="men">Men</option>
                <option value="kids">Kids</option>
                <option value="unisex">Unisex</option>
              </select>
            </Field>
            <Field label="Sort order"><input type="number" className={inputCls} value={catForm.sortOrder} onChange={(e) => setCatForm({ ...catForm, sortOrder: e.target.value })} /></Field>
            <Field label="Image URL"><input className={inputCls} value={catForm.image} onChange={(e) => setCatForm({ ...catForm, image: e.target.value })} /></Field>
            <Field label="Banner URL"><input className={inputCls} value={catForm.banner} onChange={(e) => setCatForm({ ...catForm, banner: e.target.value })} /></Field>
          </div>
          <Field label="বিবরণ"><textarea rows={2} className={inputCls} value={catForm.description} onChange={(e) => setCatForm({ ...catForm, description: e.target.value })} /></Field>
          <div className="flex items-center gap-3 rounded-xl border border-dashed border-[#E7DECD] p-3.5">
            <Toggle checked={catForm.active} onChange={(v) => setCatForm({ ...catForm, active: v })} label="Active" />
            <span className="text-sm font-semibold text-charcoal/75">Active (storefront-এ দেখা যাবে)</span>
          </div>
          <div className="space-y-3 rounded-xl border border-dashed border-[#E7DECD] p-3.5">
            <h4 className="text-xs font-bold uppercase tracking-[0.14em] text-charcoal/60">Category SEO</h4>
            <Field label="Meta title"><input className={inputCls} value={catForm.seoTitle} onChange={(e) => setCatForm({ ...catForm, seoTitle: e.target.value })} /></Field>
            <Field label="Meta description"><textarea rows={2} className={inputCls} value={catForm.seoDescription} onChange={(e) => setCatForm({ ...catForm, seoDescription: e.target.value })} /></Field>
            <Field label="Keywords"><input className={inputCls} value={catForm.seoKeywords} onChange={(e) => setCatForm({ ...catForm, seoKeywords: e.target.value })} /></Field>
          </div>
          <div className="flex gap-2">
            <Btn onClick={saveCategory} className="flex-1">{t("save")}</Btn>
            <Btn variant="outline" onClick={() => setCatFormOpen(false)}>বাতিল</Btn>
          </div>
        </div>
      </Modal>

      {/* Collection modal */}
      <Modal open={colFormOpen} onClose={() => setColFormOpen(false)} title={editingCol ? "Edit collection" : "New collection"} wide>
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="নাম *"><input className={inputCls} value={colForm.name} onChange={(e) => setColForm({ ...colForm, name: e.target.value })} placeholder="যেমন: Eid Collection" /></Field>
            <Field label="Type">
              <select className={inputCls} value={colForm.type} onChange={(e) => setColForm({ ...colForm, type: e.target.value })}>
                <option value="collection">Collection</option>
                <option value="seasonal">Seasonal</option>
                <option value="campaign">Campaign</option>
                <option value="eid">Eid</option>
                <option value="wedding">Wedding</option>
                <option value="summer">Summer</option>
                <option value="winter">Winter</option>
              </select>
            </Field>
            <Field label="Season"><input className={inputCls} value={colForm.season} onChange={(e) => setColForm({ ...colForm, season: e.target.value })} placeholder="Eid 2026" /></Field>
            <Field label="Cover image URL"><input className={inputCls} value={colForm.coverImage} onChange={(e) => setColForm({ ...colForm, coverImage: e.target.value })} /></Field>
            <Field label="শুরু (schedule)"><input type="date" className={inputCls} value={colForm.scheduledFrom} onChange={(e) => setColForm({ ...colForm, scheduledFrom: e.target.value })} /></Field>
            <Field label="শেষ (schedule)"><input type="date" className={inputCls} value={colForm.scheduledTo} onChange={(e) => setColForm({ ...colForm, scheduledTo: e.target.value })} /></Field>
          </div>
          <Field label="বিবরণ"><textarea rows={2} className={inputCls} value={colForm.description} onChange={(e) => setColForm({ ...colForm, description: e.target.value })} /></Field>
          <CheckRow checked={colForm.active} onChange={(v) => setColForm({ ...colForm, active: v })} label="Active" />
          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-charcoal/55">
              Products assign করুন ({colForm.productIds.length} selected)
            </p>
            <div className="max-h-56 space-y-1 overflow-y-auto rounded-xl border border-[#E7DECD] bg-white p-3">
              {products.length === 0 && <p className="text-sm text-charcoal/55">কোনো product নেই।</p>}
              {products.map((p) => (
                <CheckRow key={p._id} checked={colForm.productIds.includes(p._id)} onChange={() => toggleProduct(p._id)} label={`${p.name} — ${p.sku || ""}`} />
              ))}
            </div>
          </div>
          <div className="flex gap-2">
            <Btn onClick={saveCollection} className="flex-1">{t("save")}</Btn>
            <Btn variant="outline" onClick={() => setColFormOpen(false)}>বাতিল</Btn>
          </div>
        </div>
      </Modal>

      <Confirm
        open={!!confirmCat} title="Category মুছে ফেলবেন?"
        body={`"${confirmCat?.name}" মুছে যাবে। এর subcategory গুলো main category হয়ে যাবে, products থেকে category সরবে না (id থেকেই যাবে)।`}
        onCancel={() => setConfirmCat(null)}
        onConfirm={async () => { if (confirmCat) await sale(() => api.del(`/categories/${confirmCat._id}`), "Category মুছে গেছে"); setConfirmCat(null); }}
      />
      <Confirm
        open={!!confirmCol} title="Collection মুছে ফেলবেন?"
        body={`"${confirmCol?.name}" মুছে যাবে। Products গুলো থাকবে, শুধু এই collection থেকে সরে যাবে।`}
        onCancel={() => setConfirmCol(null)}
        onConfirm={async () => { if (confirmCol) await sale(() => api.del(`/collections/${confirmCol._id}`), "Collection মুছে গেছে"); setConfirmCol(null); }}
      />
    </div>
  );
}
