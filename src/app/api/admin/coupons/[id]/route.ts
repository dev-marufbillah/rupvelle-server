import { boot, err, ok, readJson } from "@/lib/api";
import { guard } from "@/lib/auth";
import { Coupon } from "@/lib/models";
import { audit } from "@/lib/system";

export const runtime = "nodejs";

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  await boot();
  const g = await guard("coupons");
  if ("error" in g) return err(g.error, g.status);
  const { id } = await ctx.params;
  const doc = await Coupon.findById(id);
  if (!doc) return err("Coupon পাওয়া যায়নি", 404);
  const b = await readJson<Record<string, unknown>>(req);
  if (b.code !== undefined) {
    const code = String(b.code).trim().toUpperCase();
    const dup = await Coupon.findOne({ code, _id: { $ne: id } }).lean();
    if (dup) return err("এই code আগেই আছে", 409);
    doc.code = code;
  }
  if (b.type !== undefined && ["percent", "fixed", "free_shipping"].includes(String(b.type))) doc.type = String(b.type) as typeof doc.type;
  if (b.value !== undefined) doc.value = Math.max(0, Number(b.value) || 0);
  if (b.minOrder !== undefined) doc.minOrder = Math.max(0, Number(b.minOrder) || 0);
  if (b.expiry !== undefined) doc.expiry = b.expiry ? new Date(String(b.expiry)) : undefined;
  if (b.usageLimit !== undefined) doc.usageLimit = Math.max(0, Number(b.usageLimit) || 0);
  if (b.active !== undefined) doc.active = !!b.active;
  if (b.description !== undefined) doc.description = String(b.description);
  await doc.save();
  await audit(g.admin, "coupon.update", "Coupon", id, doc.code);
  return ok(doc);
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await boot();
  const g = await guard("coupons");
  if ("error" in g) return err(g.error, g.status);
  const { id } = await ctx.params;
  const doc = await Coupon.findByIdAndDelete(id);
  if (!doc) return err("Coupon পাওয়া যায়নি", 404);
  await audit(g.admin, "coupon.delete", "Coupon", id, doc.code);
  return ok({ deleted: id });
}
