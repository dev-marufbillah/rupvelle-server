import { boot, err, listQuery, ok, paged } from "@/lib/api";
import { guard } from "@/lib/auth";
import { AuditLog, LoginLog } from "@/lib/models";

export const runtime = "nodejs";

export async function GET(req: Request) {
  await boot();
  const g = await guard("settings");
  if ("error" in g) return err(g.error, g.status);
  const q = listQuery(req);
  const url = new URL(req.url);
  const kind = url.searchParams.get("kind") || "audit";
  if (kind === "logins") {
    const [items, total] = await Promise.all([
      LoginLog.find().sort({ createdAt: -1 }).skip(q.skip).limit(q.limit).lean(),
      LoginLog.countDocuments(),
    ]);
    return ok({ ...paged(items, total, q), kind });
  }
  const filter: Record<string, unknown> = {};
  const entity = url.searchParams.get("entity");
  if (entity) filter.entity = entity;
  if (q.q) filter.action = new RegExp(q.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  const [items, total] = await Promise.all([
    AuditLog.find(filter).sort({ createdAt: -1 }).skip(q.skip).limit(q.limit).lean(),
    AuditLog.countDocuments(filter),
  ]);
  return ok({ ...paged(items, total, q), kind });
}
