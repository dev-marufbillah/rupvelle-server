import { boot, err, ok, readJson } from "@/lib/api";
import { guard } from "@/lib/auth";
import { ORDER_STATUSES, Order } from "@/lib/models";
import { applyOrderStatus } from "@/lib/orderOps";
import { audit } from "@/lib/system";

export const runtime = "nodejs";

/** Bulk status update for selected orders. */
export async function POST(req: Request) {
  await boot();
  const g = await guard("orders");
  if ("error" in g) return err(g.error, g.status);
  const b = await readJson<{ ids?: string[]; status?: string }>(req);
  const ids = (b.ids || []).filter(Boolean);
  const status = b.status || "";
  if (!ids.length) return err("কোনো order সিলেক্ট করা হয়নি", 422);
  if (!(ORDER_STATUSES as readonly string[]).includes(status)) return err("Invalid status", 422);

  let updated = 0;
  for (const id of ids) {
    const doc = await Order.findById(id);
    if (!doc || doc.status === status) continue;
    await applyOrderStatus(doc, status, g.admin, "Bulk update");
    updated += 1;
  }
  await audit(g.admin, "order.bulk." + status, "Order", ids.join(","), `${updated} updated`);
  return ok({ updated, ids: ids.length, status });
}
