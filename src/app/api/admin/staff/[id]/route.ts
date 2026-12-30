import { boot, err, ok, readJson } from "@/lib/api";
import { guard, hashPassword } from "@/lib/auth";
import { AdminUser, ROLES, type Role } from "@/lib/models";
import { audit } from "@/lib/system";

export const runtime = "nodejs";

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  await boot();
  const g = await guard("staff");
  if ("error" in g) return err(g.error, g.status);
  const { id } = await ctx.params;
  const doc = await AdminUser.findById(id);
  if (!doc) return err("Staff পাওয়া যায়নি", 404);
  const b = await readJson<Record<string, unknown>>(req);

  if (b.active !== undefined && id === g.admin.id && !b.active)
    return err("নিজের অ্যাকাউন্ট বন্ধ করা যাবে না", 422);
  if (b.name !== undefined) doc.name = String(b.name).trim() || doc.name;
  if (b.role !== undefined && (ROLES as readonly string[]).includes(String(b.role)))
    doc.role = String(b.role) as Role;
  if (b.active !== undefined) doc.active = !!b.active;
  if (b.password !== undefined && String(b.password)) {
    if (String(b.password).length < 8) return err("Password কমপক্ষে 8 অক্ষরের হতে হবে", 422);
    doc.passwordHash = await hashPassword(String(b.password));
  }
  await doc.save();
  await audit(g.admin, "staff.update", "AdminUser", id, `${doc.email} (${doc.role}, active=${doc.active})`);
  const { passwordHash: _ph, ...safe } = doc.toObject();
  void _ph;
  return ok(safe);
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await boot();
  const g = await guard("staff");
  if ("error" in g) return err(g.error, g.status);
  const { id } = await ctx.params;
  if (id === g.admin.id) return err("নিজের অ্যাকাউন্ট মুছে ফেলা যাবে না", 422);
  const doc = await AdminUser.findById(id);
  if (!doc) return err("Staff পাওয়া যায়নি", 404);
  if (doc.role === "super_admin") {
    const supers = await AdminUser.countDocuments({ role: "super_admin" });
    if (supers <= 1) return err("শেষ super admin মুছে ফেলা যাবে না", 422);
  }
  await doc.deleteOne();
  await audit(g.admin, "staff.delete", "AdminUser", id, doc.email);
  return ok({ deleted: id });
}
