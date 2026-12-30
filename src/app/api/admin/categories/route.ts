import { boot, err, ok, readJson, slugify } from "@/lib/api";
import { guard } from "@/lib/auth";
import { Category } from "@/lib/models";
import { audit } from "@/lib/system";

export const runtime = "nodejs";

export async function GET() {
  await boot();
  const g = await guard("categories");
  if ("error" in g) return err(g.error, g.status);
  const items = await Category.find().sort({ sortOrder: 1, createdAt: 1 }).lean();
  return ok({ items, total: items.length });
}

export async function POST(req: Request) {
  await boot();
  const g = await guard("categories");
  if ("error" in g) return err(g.error, g.status);
  const b = await readJson<Record<string, unknown>>(req);
  const name = String(b.name || "").trim();
  if (!name) return err("Category name প্রয়োজন", 422);
  let slug = slugify(String(b.slug || name)) || "category";
  let n = 2;
  while (await Category.findOne({ slug }).lean()) slug = (slugify(String(b.slug || name)) || "category") + "-" + n++;
  const doc = await Category.create({
    name,
    nameBn: String(b.nameBn || ""),
    slug,
    parentId: b.parentId ? String(b.parentId) : null,
    description: String(b.description || ""),
    image: String(b.image || ""),
    banner: String(b.banner || ""),
    sortOrder: Number(b.sortOrder || 0) || 0,
    active: b.active !== false,
    audience: ["women", "men", "kids", "unisex"].includes(String(b.audience)) ? String(b.audience) : "unisex",
    seo: {
      title: String((b.seo as Record<string, unknown>)?.title || ""),
      description: String((b.seo as Record<string, unknown>)?.description || ""),
      keywords: String((b.seo as Record<string, unknown>)?.keywords || ""),
    },
  });
  await audit(g.admin, "category.create", "Category", String(doc._id), name);
  return ok(doc, 201);
}
