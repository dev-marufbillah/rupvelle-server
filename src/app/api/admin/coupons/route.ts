import { boot, err, listQuery, ok, paged, readJson } from "@/lib/api";
import { guard } from "@/lib/auth";
import { Coupon } from "@/lib/models";
import { audit } from "@/lib/system";

export const runtime = "nodejs";

export async function GET(req: Request) {
  await boot();
  const g = await guard("coupons");
  if ("error" in g) return err(g.error, g.status);
  const q = listQuery(req);
  const filter: Record<string, unknown> = {};
  if (q.q) filter.code = new RegExp(q.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  const [items, total] = await Promise.all([
    Coupon.find(filter).sort({ createdAt: -1 }).skip(q.skip).limit(q.limit).lean(),
    Coupon.countDocuments(filter),
  ]);
  return ok(paged(items, total, q));
}

export async function POST(req: Request) {
  await boot();
  const g = await guard("coupons");
  if ("error" in g) return err(g.error, g.status);
  const b = await readJson<Record<string, unknown>>(req);
  const code = String(b.code || "").trim().toUpperCase();
  if (!code) return err("Coupon code প্রয়োজন", 422);
  if (await Coupon.findOne({ code }).lean()) return err("এই code আগেই আছে", 409);
  const type = ["percent", "fixed", "free_shipping"].includes(String(b.type)) ? String(b.type) : "percent";
  const doc = await Coupon.create({
    code,
    type,
    value: Math.max(0, Number(b.value || 0) || 0),
    minOrder: Math.max(0, Number(b.minOrder || 0) || 0),
    expiry: b.expiry ? new Date(String(b.expiry)) : undefined,
    usageLimit: Math.max(0, Number(b.usageLimit || 0) || 0),
    usedCount: 0,
    active: b.active !== false,
    description: String(b.description || ""),
  });
  await audit(g.admin, "coupon.create", "Coupon", String(doc._id), code);
  return ok(doc, 201);
}
