import { boot, err, ok, readJson } from "@/lib/api";
import { guard } from "@/lib/auth";
import { Notification } from "@/lib/models";

export const runtime = "nodejs";

export async function GET(req: Request) {
  await boot();
  const g = await guard("notifications");
  if ("error" in g) return err(g.error, g.status);
  const url = new URL(req.url);
  const onlyUnread = url.searchParams.get("unread") === "1";
  const [items, unread] = await Promise.all([
    Notification.find(onlyUnread ? { read: false } : {}).sort({ createdAt: -1 }).limit(100).lean(),
    Notification.countDocuments({ read: false }),
  ]);
  return ok({ items, unread });
}

/** Mark all (or given ids) as read. */
export async function POST(req: Request) {
  await boot();
  const g = await guard("notifications");
  if ("error" in g) return err(g.error, g.status);
  const b = await readJson<{ all?: boolean; ids?: string[] }>(req);
  if (b.all) await Notification.updateMany({ read: false }, { $set: { read: true } });
  else if (b.ids?.length) await Notification.updateMany({ _id: { $in: b.ids } }, { $set: { read: true } });
  else return err("all=true অথবা ids[] দিন", 422);
  return ok({ done: true });
}
