import { boot, err, ok, readJson } from "@/lib/api";
import { guard } from "@/lib/auth";
import { Review } from "@/lib/models";
import { recomputeRating } from "@/lib/ratings";
import { audit } from "@/lib/system";

export const runtime = "nodejs";

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  await boot();
  const g = await guard("reviews");
  if ("error" in g) return err(g.error, g.status);
  const { id } = await ctx.params;
  const doc = await Review.findById(id);
  if (!doc) return err("Review পাওয়া যায়নি", 404);
  const b = await readJson<Record<string, unknown>>(req);
  if (b.status !== undefined && ["pending", "approved", "rejected"].includes(String(b.status)))
    doc.status = String(b.status) as typeof doc.status;
  if (b.reply !== undefined) doc.reply = String(b.reply);
  await doc.save();
  await recomputeRating(doc.productId);
  await audit(g.admin, "review.moderate", "Review", id, doc.status);
  return ok(doc);
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await boot();
  const g = await guard("reviews");
  if ("error" in g) return err(g.error, g.status);
  const { id } = await ctx.params;
  const doc = await Review.findByIdAndDelete(id);
  if (!doc) return err("Review পাওয়া যায়নি", 404);
  await recomputeRating(doc.productId);
  await audit(g.admin, "review.delete", "Review", id, doc.productName);
  return ok({ deleted: id });
}
