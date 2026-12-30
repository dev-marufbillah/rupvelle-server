import { boot, err, ok, readJson } from "@/lib/api";
import { guard } from "@/lib/auth";
import { Product } from "@/lib/models";
import { audit } from "@/lib/system";
import { uniqueSlug } from "@/lib/api";

export const runtime = "nodejs";

/** Bulk actions: delete · publish · draft · feature · unfeature · duplicate */
export async function POST(req: Request) {
  await boot();
  const g = await guard("products");
  if ("error" in g) return err(g.error, g.status);
  const b = await readJson<{ action?: string; ids?: string[] }>(req);
  const ids = (b.ids || []).filter(Boolean);
  const action = b.action || "";
  if (!ids.length) return err("কোনো product সিলেক্ট করা হয়নি", 422);

  let affected = 0;
  if (action === "delete") {
    const r = await Product.deleteMany({ _id: { $in: ids } });
    affected = r.deletedCount || 0;
  } else if (action === "publish" || action === "draft") {
    const r = await Product.updateMany(
      { _id: { $in: ids } },
      { $set: { status: action === "publish" ? "published" : "draft" } },
    );
    affected = r.modifiedCount || 0;
  } else if (action === "feature" || action === "unfeature") {
    const r = await Product.updateMany(
      { _id: { $in: ids } },
      { $set: { featured: action === "feature" } },
    );
    affected = r.modifiedCount || 0;
  } else if (action === "duplicate") {
    for (const id of ids) {
      const src = await Product.findById(id).lean();
      if (!src) continue;
      const { _id, ...rest } = src as Record<string, unknown> & { _id: string };
      void _id;
      const copy = await Product.create({
        ...rest,
        name: String(rest.name) + " (copy)",
        slug: await uniqueSlug(String(rest.name) + " copy"),
        sku: String(rest.sku || "") ? String(rest.sku) + "-C" + Date.now().toString(36).toUpperCase() : "",
        status: "draft",
        featured: false,
        newArrival: false,
        bestSeller: false,
        trending: false,
      });
      void copy;
      affected += 1;
    }
  } else {
    return err("অজানা action", 422);
  }

  await audit(g.admin, "product.bulk." + action, "Product", ids.join(","), `${affected} affected`);
  return ok({ affected, action });
}
