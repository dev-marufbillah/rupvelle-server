import { boot, err, ok, readJson } from "@/lib/api";
import { guard } from "@/lib/auth";
import { Product } from "@/lib/models";
import { audit } from "@/lib/system";
import { sanitizeVariants, uniqueSlug } from "@/lib/api";

export const runtime = "nodejs";

/**
 * CSV import: the browser parses the CSV and POSTs rows as JSON.
 * Each row becomes a draft product (admin reviews before publish).
 */
export async function POST(req: Request) {
  await boot();
  const g = await guard("products");
  if ("error" in g) return err(g.error, g.status);
  const b = await readJson<{ rows?: Record<string, string>[] }>(req);
  const rows = Array.isArray(b.rows) ? b.rows : [];
  if (!rows.length) return err("কোনো row পাওয়া যায়নি", 422);
  if (rows.length > 500) return err("একবারে সর্বোচ্চ 500 row import করা যাবে", 422);

  let created = 0;
  const errors: string[] = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]!;
    const name = (r.name || "").trim();
    if (!name) {
      errors.push(`Row ${i + 2}: name নেই`);
      continue;
    }
    try {
      const regularPrice = Math.max(0, Number(r.regularPrice || r.salePrice || 0) || 0);
      await Product.create({
        name,
        nameBn: r.nameBn || "",
        slug: await uniqueSlug(r.slug || name),
        sku: r.sku || "",
        barcode: r.barcode || "",
        description: r.description || "",
        regularPrice,
        salePrice: Math.max(0, Number(r.salePrice || regularPrice) || 0),
        costPrice: Math.max(0, Number(r.costPrice || 0) || 0),
        images: (r.images || "").split("|").map((s) => s.trim()).filter(Boolean),
        categoryId: r.categoryId || "",
        subcategory: r.subcategory || "",
        collectionId: r.collectionId || "",
        brand: r.brand || "RUPVELLE",
        tags: (r.tags || "").split("|").map((s) => s.trim()).filter(Boolean),
        featured: r.featured === "yes" || r.featured === "true",
        newArrival: r.newArrival === "yes" || r.newArrival === "true",
        bestSeller: r.bestSeller === "yes" || r.bestSeller === "true",
        trending: r.trending === "yes" || r.trending === "true",
        status: "draft",
        variants: sanitizeVariants(
          (r.sizes || "M")
            .split(",")
            .map((s) => ({ size: s.trim(), color: r.color || "", stock: Number(r.stock || 0) || 0 })),
        ),
      });
      created += 1;
    } catch (e) {
      errors.push(`Row ${i + 2}: ${e instanceof Error ? e.message : "error"}`);
    }
  }
  await audit(g.admin, "product.import", "Product", "", `${created} created, ${errors.length} failed`);
  return ok({ created, failed: errors.length, errors: errors.slice(0, 20) });
}
