import { boot, err, listQuery, ok, paged, readJson, sanitizeVariants, uniqueSlug } from "@/lib/api";
import { guard } from "@/lib/auth";
import { Product } from "@/lib/models";
import { audit } from "@/lib/system";

export const runtime = "nodejs";

export async function GET(req: Request) {
  await boot();
  const g = await guard("products");
  if ("error" in g) return err(g.error, g.status);
  const q = listQuery(req);
  const url = new URL(req.url);
  const filter: Record<string, unknown> = {};
  if (q.q) {
    const rx = new RegExp(q.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ name: rx }, { nameBn: rx }, { sku: rx }, { barcode: rx }];
  }
  const status = url.searchParams.get("status");
  if (status) filter.status = status;
  const categoryId = url.searchParams.get("categoryId");
  if (categoryId) filter.categoryId = categoryId;
  const collectionId = url.searchParams.get("collectionId");
  if (collectionId) filter.collectionId = collectionId;
  const flag = url.searchParams.get("flag");
  if (flag === "featured") filter.featured = true;
  if (flag === "new") filter.newArrival = true;
  if (flag === "best") filter.bestSeller = true;
  if (flag === "trending") filter.trending = true;

  const sort: Record<string, 1 | -1> = { [q.sort]: q.dir };
  const [items, total] = await Promise.all([
    Product.find(filter).sort(sort).skip(q.skip).limit(q.limit).lean(),
    Product.countDocuments(filter),
  ]);
  return ok(paged(items, total, q));
}

export async function POST(req: Request) {
  await boot();
  const g = await guard("products");
  if ("error" in g) return err(g.error, g.status);
  const b = await readJson<Record<string, unknown>>(req);
  const name = String(b.name || "").trim();
  if (!name) return err("Product name প্রয়োজন", 422);
  const regularPrice = Math.max(0, Number(b.regularPrice || 0) || 0);
  const salePrice = Math.max(0, Number(b.salePrice ?? b.regularPrice ?? 0) || 0);
  const slug = await uniqueSlug(String(b.slug || name));
  const doc = await Product.create({
    name,
    nameBn: String(b.nameBn || ""),
    slug,
    sku: String(b.sku || ""),
    barcode: String(b.barcode || ""),
    description: String(b.description || ""),
    regularPrice,
    salePrice,
    costPrice: Math.max(0, Number(b.costPrice || 0) || 0),
    images: Array.isArray(b.images) ? b.images.map(String).filter(Boolean) : [],
    video: String(b.video || ""),
    categoryId: String(b.categoryId || ""),
    subcategory: String(b.subcategory || ""),
    collectionId: String(b.collectionId || ""),
    brand: String(b.brand || "RUPVELLE"),
    tags: Array.isArray(b.tags) ? b.tags.map(String).filter(Boolean) : [],
    featured: !!b.featured,
    newArrival: !!b.newArrival,
    bestSeller: !!b.bestSeller,
    trending: !!b.trending,
    relatedIds: Array.isArray(b.relatedIds) ? b.relatedIds.map(String) : [],
    status: ["draft", "published", "scheduled"].includes(String(b.status))
      ? String(b.status)
      : "draft",
    publishedAt: b.publishedAt ? new Date(String(b.publishedAt)) : undefined,
    lowStockThreshold: Math.max(0, Number(b.lowStockThreshold || 5) || 0),
    variants: sanitizeVariants(b.variants),
    seo: {
      title: String((b.seo as Record<string, unknown>)?.title || ""),
      description: String((b.seo as Record<string, unknown>)?.description || ""),
      keywords: String((b.seo as Record<string, unknown>)?.keywords || ""),
      slug: String((b.seo as Record<string, unknown>)?.slug || ""),
    },
  });
  await audit(g.admin, "product.create", "Product", String(doc._id), name);
  return ok(doc, 201);
}
