import { boot, err, ok, readJson } from "@/lib/api";
import { guard } from "@/lib/auth";
import { Setting } from "@/lib/models";
import { audit, setSetting } from "@/lib/system";

export const runtime = "nodejs";

export async function GET() {
  await boot();
  const g = await guard("settings");
  if ("error" in g) return err(g.error, g.status);
  const docs = await Setting.find().lean();
  const map: Record<string, unknown> = {};
  for (const d of docs) map[d.key] = d.value;
  return ok(map);
}

/** PUT {key, value} or {values: {key: value, ...}} */
export async function PUT(req: Request) {
  await boot();
  const g = await guard("settings");
  if ("error" in g) return err(g.error, g.status);
  const b = await readJson<{ key?: string; value?: unknown; values?: Record<string, unknown> }>(req);
  if (b.values && typeof b.values === "object") {
    for (const [key, value] of Object.entries(b.values)) await setSetting(key, value);
    await audit(g.admin, "settings.update", "Setting", "", Object.keys(b.values).join(","));
    return ok({ updated: Object.keys(b.values).length });
  }
  if (!b.key) return err("key প্রয়োজন", 422);
  await setSetting(b.key, b.value ?? {});
  await audit(g.admin, "settings.update", "Setting", b.key, "");
  return ok({ key: b.key });
}
