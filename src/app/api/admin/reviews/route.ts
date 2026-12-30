import { boot, err, listQuery, ok, paged, readJson } from "@/lib/api";
import { guard } from "@/lib/auth";
import { Product, Review } from "@/lib/models";
import { recomputeRating } from "@/lib/ratings";
import { audit } from "@/lib/system";

export const runtime = "nodejs";

export async function GET(req: Request) {
  await boot();
  const g = await guard("reviews");
  if ("error" in g) return err(g.error, g.status);
  const q = listQuery(req);
  const url = new URL(req.url);
  const filter: Record<string, unknown> = {};
  const status = url.searchParams.get("status");
  if (status) filter.status = status;
  const productId = url.searchParams.get("productId");
  if (productId) filter.productId = productId;
  if (q.q) {
    const rx = new RegExp(q.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ customerName: rx }, { productName: rx }, { body: rx }];
  }
  const [items, total] = await Promise.all([
    Review.find(filter).sort({ createdAt: -1 }).skip(q.skip).limit(q.limit).lean(),
    Review.countDocuments(filter),
  ]);
  const counts = {
    pending: await Review.countDocuments({ status: "pending" }),
    approved: await Review.countDocuments({ status: "approved" }),
    rejected: await Review.countDocuments({ status: "rejected" }),
  };
  return ok({ ...paged(items, total, q), counts });
}

/** Admin-entered review (e.g. transcribed feedback) — defaults pending unless approved. */
export async function POST(req: Request) {
  await boot();
  const g = await guard("reviews");
  if ("error" in g) return err(g.error, g.status);
  const b = await readJson<Record<string, unknown>>(req);
  const productId = String(b.productId || "");
  if (!productId) return err("productId প্রয়োজন", 422);
  const product = await Product.findById(productId).lean();
  if (!product) return err("Product পাওয়া যায়নি", 404);
  const rating = Math.min(5, Math.max(1, Math.round(Number(b.rating || 5) || 5)));
  const status = b.status === "approved" ? "approved" : "pending";
  const doc = await Review.create({
    productId,
    productName: product.name,
    customerName: String(b.customerName || ""),
    rating,
    title: String(b.title || ""),
    body: String(b.body || ""),
    status,
    reply: "",
    verifiedPurchase: !!b.verifiedPurchase,
  });
  if (status === "approved") await recomputeRating(productId);
  await audit(g.admin, "review.create", "Review", String(doc._id), product.name);
  return ok(doc, 201);
}
