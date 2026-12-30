import { boot, err, ok, readJson } from "@/lib/api";
import { guard } from "@/lib/auth";
import { Media } from "@/lib/models";
import { audit } from "@/lib/system";

export const runtime = "nodejs";

const MAX_DATA_URL = 1_600_000; // ~1.2MB image as data URL

export async function GET(req: Request) {
  await boot();
  const g = await guard("media");
  if ("error" in g) return err(g.error, g.status);
  const url = new URL(req.url);
  const filter: Record<string, unknown> = {};
  if (url.searchParams.get("type")) filter.type = url.searchParams.get("type");
  if (url.searchParams.get("category")) filter.category = url.searchParams.get("category");
  const q = (url.searchParams.get("q") || "").trim();
  if (q) filter.title = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  const items = await Media.find(filter).sort({ createdAt: -1 }).limit(200).lean();
  return ok({ items, total: items.length });
}

/**
 * Add media by URL, or by uploaded file sent as a data URL (stored
 * as-is for the demo store). Cloudinary upload replaces this when
 * CLOUDINARY_* env vars are configured.
 */
export async function POST(req: Request) {
  await boot();
  const g = await guard("media");
  if ("error" in g) return err(g.error, g.status);
  const b = await readJson<Record<string, unknown>>(req);
  const type = ["image", "video", "model", "other"].includes(String(b.type)) ? String(b.type) : "image";
  let url = String(b.url || "").trim();
  let sizeBytes = Math.max(0, Number(b.sizeBytes || 0) || 0);
  if (!url && typeof b.dataUrl === "string") {
    if (b.dataUrl.length > MAX_DATA_URL) return err("ছবিটি বড় (সর্বোচ্চ ~1.2MB upload করা যাবে)", 422);
    url = b.dataUrl;
    sizeBytes = Math.round((b.dataUrl.length * 3) / 4);
  }
  if (!url) return err("URL অথবা ছবি প্রয়োজন", 422);
  const doc = await Media.create({
    url,
    type,
    title: String(b.title || ""),
    category: String(b.category || "general"),
    sizeBytes,
  });
  await audit(g.admin, "media.create", "Media", String(doc._id), doc.title || url.slice(0, 60));
  return ok(doc, 201);
}

export async function DELETE(req: Request) {
  await boot();
  const g = await guard("media");
  if ("error" in g) return err(g.error, g.status);
  const id = new URL(req.url).searchParams.get("id") || "";
  const doc = await Media.findByIdAndDelete(id);
  if (!doc) return err("Media পাওয়া যায়নি", 404);
  await audit(g.admin, "media.delete", "Media", id, doc.title);
  return ok({ deleted: id });
}
