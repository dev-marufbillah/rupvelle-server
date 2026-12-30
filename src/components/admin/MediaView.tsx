"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Box, Clapperboard, Copy, Image as ImageIcon, Plus, Trash2, Upload } from "lucide-react";
import Image from "next/image";
import { api, type MediaItem } from "./api";
import {
  Badge, Btn, Card, Confirm, Empty, Field, IconBtn, Modal, PageHead,
  Spinner, inputCls, useToast,
} from "./ui";
import { useLang } from "./lang";

const TYPE_META: Record<string, { label: string; icon: typeof ImageIcon }> = {
  image: { label: "Image", icon: ImageIcon },
  video: { label: "Video", icon: Clapperboard },
  model: { label: "3D Model", icon: Box },
  other: { label: "File", icon: ImageIcon },
};

export default function MediaView() {
  const { t } = useLang();
  const toast = useToast();
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [typeF, setTypeF] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ url: "", title: "", category: "general", type: "image" });
  const [fileData, setFileData] = useState<{ dataUrl: string; type: string; size: number; name: string } | null>(null);
  const [confirmDel, setConfirmDel] = useState<MediaItem | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      if (typeF) params.set("type", typeF);
      const d = await api.get<{ items: MediaItem[] }>(`/media${params.toString() ? "?" + params : ""}`);
      setItems(d.items);
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "লোড হয়নি", "err");
    } finally { setLoading(false); }
  };

  useEffect(() => { void load(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typeF]);

  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 1_200_000) { toast.push("ছবিটি বড় — সর্বোচ্চ ~1.2MB upload করা যাবে (Cloudinary পরে)", "err"); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const type = file.type.startsWith("video") ? "video" : file.name.match(/\.(glb|gltf)$/i) ? "model" : "image";
      setFileData({ dataUrl, type, size: file.size, name: file.name });
      setForm((f) => ({ ...f, title: f.title || file.name.replace(/\.[^.]+$/, ""), type }));
    };
    reader.readAsDataURL(file);
  };

  const saveMedia = async () => {
    if (!form.url.trim() && !fileData) { toast.push("URL দিন অথবা ছবি upload করুন", "err"); return; }
    try {
      await api.post("/media", {
        url: form.url.trim(),
        dataUrl: fileData?.dataUrl,
        sizeBytes: fileData?.size,
        type: fileData?.type || form.type,
        title: form.title,
        category: form.category || "general",
      });
      toast.push("Media যোগ হয়েছে");
      setAddOpen(false);
      setForm({ url: "", title: "", category: "general", type: "image" });
      setFileData(null);
      void load();
    } catch (e) {
      toast.push(e instanceof Error ? e.message : "হয়নি", "err");
    }
  };

  const copyUrl = async (url: string) => {
    try { await navigator.clipboard.writeText(url.startsWith("http") ? url : window.location.origin + url); toast.push("URL copy হয়েছে"); }
    catch { toast.push("Copy করা যায়নি", "err"); }
  };

  return (
    <div>
      <PageHead
        title={t("media")}
        sub="Product ছবি, banner, video ও 3D asset — URL অথবা file upload (demo store-এ data URL হিসেবে; Cloudinary key সেট করলে cloud upload চালু হবে)।"
        actions={
          <>
            <input ref={fileRef} type="file" accept="image/*,video/*,.glb,.gltf" className="hidden" onChange={onFile} />
            <Btn variant="outline" onClick={() => fileRef.current?.click()}><Upload className="h-4 w-4" aria-hidden="true" /> Upload</Btn>
            <Btn onClick={() => setAddOpen(true)}><Plus className="h-4 w-4" aria-hidden="true" /> URL যোগ</Btn>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void load(); }}
          placeholder="Title খুঁজুন…" className={`${inputCls} max-w-xs rounded-full`} />
        <Btn variant="outline" onClick={() => void load()}>খুঁজুন</Btn>
        <select value={typeF} onChange={(e) => setTypeF(e.target.value)} className="rounded-full border border-[#E7DECD] bg-white px-4 py-2 text-sm outline-none focus:border-gold">
          <option value="">সব type</option>
          <option value="image">Image</option>
          <option value="video">Video</option>
          <option value="model">3D model</option>
        </select>
      </div>

      {loading ? <Spinner /> : items.length === 0 ? (
        <Card><Empty title="Media library খালি" sub="ছবি upload করুন অথবা URL যোগ করুন।" /></Card>
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
          {items.map((m) => {
            const meta = TYPE_META[m.type] || TYPE_META.image!;
            const Icon = meta.icon;
            return (
              <Card key={m._id} className="overflow-hidden">
                <div className="relative aspect-[4/3] bg-[#0B2E21]">
                  {m.type === "image" ? (
                    <Image src={m.url} alt={m.title || "media"} fill sizes="300px" className="object-contain p-2" unoptimized />
                  ) : (
                    <span className="flex h-full flex-col items-center justify-center gap-2 text-ivory/80">
                      <Icon className="h-10 w-10" aria-hidden="true" />
                      <span className="text-[10px] font-bold uppercase tracking-[0.16em]">{meta.label}</span>
                    </span>
                  )}
                </div>
                <div className="p-3">
                  <p className="truncate text-sm font-bold text-[#33251B]">{m.title || m.url.slice(0, 40)}</p>
                  <p className="truncate text-xs text-charcoal/50">{m.category} · {m.sizeBytes ? Math.round(m.sizeBytes / 1024) + " KB" : "remote"}</p>
                  <div className="mt-2 flex items-center gap-1">
                    <Badge tone="gold">{meta.label}</Badge>
                    <span className="ml-auto flex gap-0.5">
                      <IconBtn label="Copy URL" onClick={() => void copyUrl(m.url)}><Copy className="h-4 w-4" aria-hidden="true" /></IconBtn>
                      <IconBtn label="Delete media" danger onClick={() => setConfirmDel(m)}><Trash2 className="h-4 w-4" aria-hidden="true" /></IconBtn>
                    </span>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Media যোগ করুন">
        <div className="space-y-3">
          <Field label="URL"><input className={inputCls} value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} placeholder="https://clone…" /></Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Title"><input className={inputCls} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Field>
            <Field label="Category"><input className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="banner / product" /></Field>
            <Field label="Type">
              <select className={inputCls} value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                <option value="image">Image</option>
                <option value="video">Video</option>
                <option value="model">3D model (GLB/GLTF)</option>
              </select>
            </Field>
          </div>
          <p className="text-xs leading-relaxed text-charcoal/55">
            অথবা উপরের <b>Upload</b> বাটনে file সিলেক্ট করুন — demo store-এ ছবি database-এ data URL হিসেবে save হয় (সর্বোচ্চ ~1.2MB)। Production-এ Cloudinary key (CLOUDINARY_*) সেট করলে cloud media চালু হবে।
          </p>
          {fileData && <p className="rounded-lg bg-beige/60 px-3 py-2 text-sm">Selected: <b>{fileData.name}</b> ({Math.round(fileData.size / 1024)} KB)</p>}
          <div className="flex gap-2">
            <Btn onClick={saveMedia} className="flex-1">{t("save")}</Btn>
            <Btn variant="outline" onClick={() => setAddOpen(false)}>বাতিল</Btn>
          </div>
        </div>
      </Modal>

      <Confirm
        open={!!confirmDel} title="Media মুছে ফেলবেন?"
        body={`"${confirmDel?.title || "এই file"}" library থেকে মুছে যাবে।`}
        onCancel={() => setConfirmDel(null)}
        onConfirm={async () => { if (confirmDel) { await api.del(`/media?id=${confirmDel._id}`); toast.push("মুছে গেছে"); void load(); } setConfirmDel(null); }}
      />
    </div>
  );
}
