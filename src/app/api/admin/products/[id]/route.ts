import { boot, err, ok, readJson } from "@/lib/api";
import { guard } from "@/lib/auth";
import { Product } from "@/lib/models";
import { audit } from "@/lib/system";
import { sanitizeVariants, uniqueSlug } from "@/lib/api";

export const runtime = "nodejs";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  await boot();
  const g = await guard("products");
  if ("error" in g) return err(g.error, g.status);
  const { id } = await ctx.params;
  const doc = await Product.findById(id).lean();
  if (!doc) return err("Product পাওয়া যায়নি", 404);
  return ok(doc);
}

export async function PUT(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  await boot();
  const g = await guard("products");
  if ("error" in g) return err(g.error, g.status);
  const { id } = await ctx.params;
  const doc = await Product.findById(id);
  if (!doc) return err("Product পাওয়া যায়নি", 404);
  const b = await readJson<Record<string, unknown>>(req);

  if (b.name !== undefined) doc.name = String(b.name).trim() || doc.name;
  if (b.nameBn !== undefined) doc.nameBn = String(b.nameBn);
  if (b.slug !== undefined) doc.slug = await uniqueSlug(String(b.slug || doc.name), id);
  if (b.sku !== undefined) doc.sku = String(b.sku);
  if (b.barcode !== undefined) doc.barcode = String(b.barcode);
  if (b.description !== undefined) doc.description = String(b.description);
  if (b.regularPrice !== undefined) doc.regularPrice = Math.max(0, Number(b.regularPrice) || 0);
  if (b.salePrice !== undefined) doc.salePrice = Math.max(0, Number(b.salePrice) || 0);
  if (b.costPrice !== undefined) doc.costPrice = Math.max(0, Number(b.costPrice) || 0);
  if (b.images !== undefined) doc.images = Array.isArray(b.images) ? b.images.map(String).filter(Boolean) : [];
  if (b.video !== undefined) doc.video = String(b.video);
  if (b.categoryId !== undefined) doc.categoryId = String(b.categoryId);
  if (b.subcategory !== undefined) doc.subcategory = String(b.subcategory);
  if (b.collectionId !== undefined) doc.collectionId = String(b.collectionId);
  if (b.brand !== undefined) doc.brand = String(b.brand);
  if (b.tags !== undefined) doc.tags = Array.isArray(b.tags) ? b.tags.map(String).filter(Boolean) : [];
  if (b.featured !== undefined) doc.featured = !!b.featured;
  if (b.newArrival !== undefined) doc.newArrival = !!b.newArrival;
  if (b.bestSeller !== undefined) doc.bestSeller = !!b.bestSeller;
  if (b.trending !== undefined) doc.trending = !!b.trending;
  if (b.relatedIds !== undefined) doc.relatedIds = Array.isArray(b.relatedIds) ? b.relatedIds.map(String) : [];
  if (b.status !== undefined && ["draft", "published", "scheduled"].includes(String(b.status)))
    doc.status = String(b.status) as typeof doc.status;
  if (b.publishedAt !== undefined) doc.publishedAt = b.publishedAt ? new Date(String(b.publishedAt)) : undefined;
  if (b.lowStockThreshold !== undefined) doc.lowStockThreshold = Math.max(0, Number(b.lowStockThreshold) || 0);
  if (b.variants !== undefined) doc.variants = sanitizeVariants(b.variants);
  if (b.seo !== undefined) {
    const s = b.seo as Record<string, unknown>;
    doc.seo = {
      title: String(s.title || ""),
      description: String(s.description || ""),
      keywords: String(s.keywords || ""),
      slug: String(s.slug || ""),
    };
  }
  await doc.save();
  await audit(g.admin, "product.update", "Product", id, doc.name);
  return ok(doc);
}

export async function DELETE(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  await boot();
  const g = await guard("products");
  if ("error" in g) return err(g.error, g.status);
  const { id } = await ctx.params;
  const doc = await Product.findByIdAndDelete(id);
  if (!doc) return err("Product পাওয়া যায়নি", 404);
  await audit(g.admin, "product.delete", "Product", id, doc.name);
  return ok({ deleted: id });
}
