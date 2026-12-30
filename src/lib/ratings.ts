import { Product, Review } from "./models";

/** Recompute a product's average rating from approved reviews. */
export async function recomputeRating(productId: string): Promise<void> {
  const approved = await Review.find({ productId, status: "approved" }).select("rating").lean();
  const count = approved.length;
  const avg = count ? approved.reduce((s, r) => s + r.rating, 0) / count : 0;
  await Product.findByIdAndUpdate(productId, {
    $set: { ratingAvg: Math.round(avg * 10) / 10, ratingCount: count },
  }).catch(() => null);
}
