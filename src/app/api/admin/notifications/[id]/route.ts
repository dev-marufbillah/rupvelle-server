import { boot, err, ok, readJson } from "@/lib/api";
import { guard } from "@/lib/auth";
import { Notification } from "@/lib/models";

export const runtime = "nodejs";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  await boot();
  const g = await guard("notifications");
  if ("error" in g) return err(g.error, g.status);
  const { id } = await ctx.params;
  const b = await readJson<{ read?: boolean }>(req);
  const doc = await Notification.findByIdAndUpdate(
    id,
    { $set: { read: b.read !== false } },
    { new: true },
  ).lean();
  if (!doc) return err("Notification পাওয়া যায়নি", 404);
  return ok(doc);
}
