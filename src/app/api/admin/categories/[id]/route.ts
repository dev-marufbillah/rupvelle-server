import { boot, err, ok, readJson } from "@/lib/api";
import { guard } from "@/lib/auth";
import { Category } from "@/lib/models";
import { audit } from "@/lib/system";

export const runtime = "nodejs";

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  await boot();
  const g = await guard("categories");
  if ("error" in g) return err(g.error, g.status);
  const { id } = await ctx.params;
  const doc = await Category.findById(id);
  if (!doc) return err("Category পাওয়া যায়নি", 404);
  const b = await readJson<Record<string, unknown>>(req);
  if (b.name !== undefined) doc.name = String(b.name).trim() || doc.name;
  if (b.nameBn !== undefined) doc.nameBn = String(b.nameBn);
  if (b.parentId !== undefined) doc.parentId = b.parentId ? String(b.parentId) : null;
  if (b.description !== undefined) doc.description = String(b.description);
  if (b.image !== undefined) doc.image = String(b.image);
  if (b.banner !== undefined) doc.banner = String(b.banner);
  if (b.sortOrder !== undefined) doc.sortOrder = Number(b.sortOrder) || 0;
  if (b.active !== undefined) doc.active = !!b.active;
  if (b.audience !== undefined && ["women", "men", "kids", "unisex"].includes(String(b.audience)))
    doc.audience = String(b.audience) as typeof doc.audience;
  if (b.seo !== undefined) {
    const s = b.seo as Record<string, unknown>;
    doc.seo = { title: String(s.title || ""), description: String(s.description || ""), keywords: String(s.keywords || "") };
  }
  await doc.save();
  await audit(g.admin, "category.update", "Category", id, doc.name);
  return ok(doc);
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await boot();
  const g = await guard("categories");
  if ("error" in g) return err(g.error, g.status);
  const { id } = await ctx.params;
  const doc = await Category.findByIdAndDelete(id);
  if (!doc) return err("Category পাওয়া যায়নি", 404);
  await Category.updateMany({ parentId: id }, { $set: { parentId: null } });
  await audit(g.admin, "category.delete", "Category", id, doc.name);
  return ok({ deleted: id });
}
