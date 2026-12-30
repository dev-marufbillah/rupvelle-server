import { boot, err, listQuery, ok, paged } from "@/lib/api";
import { guard } from "@/lib/auth";
import { Subscriber } from "@/lib/models";

export const runtime = "nodejs";

export async function GET(req: Request) {
  await boot();
  const g = await guard("subscribers");
  if ("error" in g) return err(g.error, g.status);
  const q = listQuery(req);
  const filter: Record<string, unknown> = {};
  if (q.q) filter.email = new RegExp(q.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  const [items, total] = await Promise.all([
    Subscriber.find(filter).sort({ createdAt: -1 }).skip(q.skip).limit(q.limit).lean(),
    Subscriber.countDocuments(filter),
  ]);
  return ok(paged(items, total, q));
}

export async function DELETE(req: Request) {
  await boot();
  const g = await guard("subscribers");
  if ("error" in g) return err(g.error, g.status);
  const id = new URL(req.url).searchParams.get("id") || "";
  const doc = await Subscriber.findByIdAndDelete(id);
  if (!doc) return err("Subscriber পাওয়া যায়নি", 404);
  return ok({ deleted: id });
}
