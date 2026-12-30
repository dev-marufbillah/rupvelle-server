import { boot, err, listQuery, ok, paged, readJson } from "@/lib/api";
import { guard } from "@/lib/auth";
import { InventoryLog, Product, type IVariant } from "@/lib/models";
import { adjustStock } from "@/lib/orderOps";
import { audit, notify } from "@/lib/system";

export const runtime = "nodejs";

export interface InventoryRow {
  productId: string;
  name: string;
  sku: string;
  variantIndex: number;
  label: string;
  size: string;
  color: string;
  fabric: string;
  stock: number;
  threshold: number;
  status: "out" | "low" | "ok";
  costPrice: number;
  price: number;
}

export async function GET(req: Request) {
  await boot();
  const g = await guard("inventory");
  if ("error" in g) return err(g.error, g.status);
  const q = listQuery(req);
  const url = new URL(req.url);
  const stockStatus = url.searchParams.get("stockStatus") || "all";

  const products = await Product.find()
    .select("name sku variants costPrice salePrice lowStockThreshold")
    .lean();
  let rows: InventoryRow[] = [];
  for (const p of products) {
    p.variants.forEach((v: IVariant, i: number) => {
      const status: InventoryRow["status"] = v.stock <= 0 ? "out" : v.stock <= p.lowStockThreshold ? "low" : "ok";
      rows.push({
        productId: String(p._id),
        name: p.name,
        sku: v.sku || p.sku,
        variantIndex: i,
        label: `${v.size} / ${v.color}${v.fabric ? " / " + v.fabric : ""}`,
        size: v.size,
        color: v.color,
        fabric: v.fabric,
        stock: v.stock,
        threshold: p.lowStockThreshold,
        status,
        costPrice: p.costPrice,
        price: p.salePrice + (v.priceDelta || 0),
      });
    });
  }
  if (q.q) {
    const rx = new RegExp(q.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    rows = rows.filter((r) => rx.test(r.name) || rx.test(r.sku) || rx.test(r.label));
  }
  if (stockStatus !== "all") rows = rows.filter((r) => r.status === stockStatus);

  const totalStock = rows.reduce((s, r) => s + r.stock, 0);
  const stockValue = rows.reduce((s, r) => s + r.stock * r.costPrice, 0);
  const history = await InventoryLog.find().sort({ createdAt: -1 }).limit(20).lean();
  const total = rows.length;
  return ok({
    ...paged(rows.slice(q.skip, q.skip + q.limit), total, q),
    summary: {
      totalStock,
      stockValue,
      lowCount: rows.filter((r) => r.status === "low").length,
      outCount: rows.filter((r) => r.status === "out").length,
      variants: total,
    },
    history,
  });
}

export async function POST(req: Request) {
  await boot();
  const g = await guard("inventory");
  if ("error" in g) return err(g.error, g.status);
  const b = await readJson<{ productId?: string; variantIndex?: number; delta?: number; reason?: string }>(req);
  const productId = String(b.productId || "");
  const variantIndex = Number(b.variantIndex ?? -1);
  const delta = Math.round(Number(b.delta) || 0);
  if (!productId || variantIndex < 0 || delta === 0) return err("productId, variantIndex ও delta দিন", 422);
  const result = await adjustStock(productId, variantIndex, delta, b.reason || "Manual adjustment", g.admin.email);
  if (!result.ok) return err(result.error || "Adjustment ব্যর্থ হয়েছে", 422);

  const product = await Product.findById(productId).lean();
  const variant = product?.variants[variantIndex];
  if (product && variant) {
    if (variant.stock <= 0)
      await notify("stock", "Out of stock", `${product.name} (${variant.size}/${variant.color})`, "").catch(() => null);
    else if (variant.stock <= product.lowStockThreshold)
      await notify("stock", "Low stock", `${product.name} (${variant.size}/${variant.color}): ${variant.stock} left`, "").catch(() => null);
  }
  await audit(g.admin, "inventory.adjust", "Product", productId, `delta=${delta} ${b.reason || ""}`);
  return ok({ productId, variantIndex, delta });
}
