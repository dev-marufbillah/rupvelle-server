import { boot, err, ok, readJson } from "@/lib/api";
import { guard } from "@/lib/auth";
import { Collection, Product } from "@/lib/models";
import { audit } from "@/lib/system";

export const runtime = "nodejs";

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  await boot();
  const g = await guard("collections");
  if ("error" in g) return err(g.error, g.status);
  const { id } = await ctx.params;
  const doc = await Collection.findById(id);
  if (!doc) return err("Collection পাওয়া যায়নি", 404);
  const b = await readJson<Record<string, unknown>>(req);
  if (b.name !== undefined) doc.name = String(b.name).trim() || doc.name;
  if (b.description !== undefined) doc.description = String(b.description);
  if (b.coverImage !== undefined) doc.coverImage = String(b.coverImage);
  if (b.type !== undefined) doc.type = String(b.type);
  if (b.season !== undefined) doc.season = String(b.season);
  if (b.scheduledFrom !== undefined) doc.scheduledFrom = b.scheduledFrom ? new Date(String(b.scheduledFrom)) : undefined;
  if (b.scheduledTo !== undefined) doc.scheduledTo = b.scheduledTo ? new Date(String(b.scheduledTo)) : undefined;
  if (b.active !== undefined) doc.active = !!b.active;
  if (b.productIds !== undefined) doc.productIds = Array.isArray(b.productIds) ? b.productIds.map(String) : [];
  await doc.save();
  // Keep product.collectionId in sync (assignment direction: collection owns membership)
  await Product.updateMany({ collectionId: id }, { $set: { collectionId: "" } });
  if (doc.productIds.length)
    await Product.updateMany({ _id: { $in: doc.productIds } }, { $set: { collectionId: id } });
  await audit(g.admin, "collection.update", "Collection", id, doc.name);
  return ok(doc);
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await boot();
  const g = await guard("collections");
  if ("error" in g) return err(g.error, g.status);
  const { id } = await ctx.params;
  const doc = await Collection.findByIdAndDelete(id);
  if (!doc) return err("Collection পাওয়া যায়নি", 404);
  await Product.updateMany({ collectionId: id }, { $set: { collectionId: "" } });
  await audit(g.admin, "collection.delete", "Collection", id, doc.name);
  return ok({ deleted: id });
}
