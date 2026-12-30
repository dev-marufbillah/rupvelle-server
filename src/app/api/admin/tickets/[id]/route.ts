import { boot, err, ok, readJson } from "@/lib/api";
import { guard } from "@/lib/auth";
import { Ticket } from "@/lib/models";
import { audit } from "@/lib/system";

export const runtime = "nodejs";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await boot();
  const g = await guard("support");
  if ("error" in g) return err(g.error, g.status);
  const { id } = await ctx.params;
  const doc = await Ticket.findById(id).lean();
  if (!doc) return err("Ticket পাওয়া যায়নি", 404);
  return ok(doc);
}

export async function PUT(req: Request, ctx: { params: Promise<{ id: string }> }) {
  await boot();
  const g = await guard("support");
  if ("error" in g) return err(g.error, g.status);
  const { id } = await ctx.params;
  const doc = await Ticket.findById(id);
  if (!doc) return err("Ticket পাওয়া যায়নি", 404);
  const b = await readJson<Record<string, unknown>>(req);
  if (b.status !== undefined && ["open", "in_progress", "resolved", "closed"].includes(String(b.status)))
    doc.status = String(b.status) as typeof doc.status;
  if (b.priority !== undefined && ["low", "normal", "high", "urgent"].includes(String(b.priority)))
    doc.priority = String(b.priority) as typeof doc.priority;
  if (b.reply !== undefined && String(b.reply).trim()) {
    doc.replies.push({ from: `${g.admin.name} (Admin)`, body: String(b.reply), at: new Date() });
    if (doc.status === "open") doc.status = "in_progress";
  }
  await doc.save();
  await audit(g.admin, "ticket.update", "Ticket", id, doc.status);
  return ok(doc);
}
