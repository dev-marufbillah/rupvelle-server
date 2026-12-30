import { boot, csvResponse, err, toCsv } from "@/lib/api";
import { guard } from "@/lib/auth";
import { Product, type IVariant } from "@/lib/models";

export const runtime = "nodejs";

export async function GET() {
  await boot();
  const g = await guard("products");
  if ("error" in g) return err(g.error, g.status);
  const products = await Product.find().sort({ createdAt: 1 }).lean();
  const csv = toCsv(
    ["name", "nameBn", "sku", "barcode", "regularPrice", "salePrice", "costPrice", "categoryId", "subcategory", "collectionId", "status", "brand", "featured", "newArrival", "bestSeller", "trending", "totalStock", "tags", "images"],
    products.map((p) => [
      p.name, p.nameBn, p.sku, p.barcode, p.regularPrice, p.salePrice, p.costPrice,
      p.categoryId, p.subcategory, p.collectionId, p.status, p.brand,
      p.featured ? "yes" : "no", p.newArrival ? "yes" : "no", p.bestSeller ? "yes" : "no", p.trending ? "yes" : "no",
      p.variants.reduce((s: number, v: IVariant) => s + v.stock, 0),
      p.tags.join("|"),
      p.images.join("|"),
    ]),
  );
  return csvResponse("rupvelle-products.csv", csv);
}
