import { boot, err, ok, readJson, slugify } from "@/lib/api";
import { guard } from "@/lib/auth";
import { Collection } from "@/lib/models";
import { audit } from "@/lib/system";

export const runtime = "nodejs";

export async function GET() {
  await boot();
  const g = await guard("collections");
  if ("error" in g) return err(g.error, g.status);
  const items = await Collection.find().sort({ createdAt: 1 }).lean();
  return ok({ items, total: items.length });
}

export async function POST(req: Request) {
  await boot();
  const g = await guard("collections");
  if ("error" in g) return err(g.error, g.status);
  const b = await readJson<Record<string, unknown>>(req);
  const name = String(b.name || "").trim();
  if (!name) return err("Collection name প্রয়োজন", 422);
  let slug = slugify(String(b.slug || name)) || "collection";
  let n = 2;
  while (await Collection.findOne({ slug }).lean()) slug = (slugify(String(b.slug || name)) || "collection") + "-" + n++;
  const doc = await Collection.create({
    name,
    slug,
    description: String(b.description || ""),
    coverImage: String(b.coverImage || ""),
    type: String(b.type || "collection"),
    season: String(b.season || ""),
    scheduledFrom: b.scheduledFrom ? new Date(String(b.scheduledFrom)) : undefined,
    scheduledTo: b.scheduledTo ? new Date(String(b.scheduledTo)) : undefined,
    active: b.active !== false,
    productIds: Array.isArray(b.productIds) ? b.productIds.map(String) : [],
  });
  await audit(g.admin, "collection.create", "Collection", String(doc._id), name);
  return ok(doc, 201);
}
