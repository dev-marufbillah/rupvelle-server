import { boot, err, ok, readJson } from "@/lib/api";
import { guard, hashPassword } from "@/lib/auth";
import { AdminUser, ROLES, type Role } from "@/lib/models";
import { audit } from "@/lib/system";

export const runtime = "nodejs";

/** Staff management — super_admin only (guard checks the "*" permission). */
export async function GET() {
  await boot();
  const g = await guard("staff");
  if ("error" in g) return err(g.error, g.status);
  const items = await AdminUser.find().sort({ createdAt: 1 }).select("-passwordHash").lean();
  return ok({ items, total: items.length });
}

export async function POST(req: Request) {
  await boot();
  const g = await guard("staff");
  if ("error" in g) return err(g.error, g.status);
  const b = await readJson<Record<string, unknown>>(req);
  const name = String(b.name || "").trim();
  const email = String(b.email || "").trim().toLowerCase();
  const password = String(b.password || "");
  const role = (ROLES as readonly string[]).includes(String(b.role)) ? (String(b.role) as Role) : "admin";
  if (!name || !email || password.length < 8) return err("Name, email ও কমপক্ষে 8 অক্ষরের password দিন", 422);
  if (await AdminUser.findOne({ email }).lean()) return err("এই email আগেই আছে", 409);
  const doc = await AdminUser.create({
    name, email, role,
    passwordHash: await hashPassword(password),
    active: true,
  });
  await audit(g.admin, "staff.create", "AdminUser", String(doc._id), `${email} (${role})`);
  const { passwordHash: _ph, ...safe } = doc.toObject();
  void _ph;
  return ok(safe, 201);
}
