import { boot, err, listQuery, ok, paged, readJson } from "@/lib/api";
import { guard } from "@/lib/auth";
import { Ticket } from "@/lib/models";
import { audit } from "@/lib/system";

export const runtime = "nodejs";

export async function GET(req: Request) {
  await boot();
  const g = await guard("support");
  if ("error" in g) return err(g.error, g.status);
  const q = listQuery(req);
  const url = new URL(req.url);
  const filter: Record<string, unknown> = {};
  if (url.searchParams.get("status")) filter.status = url.searchParams.get("status");
  if (url.searchParams.get("priority")) filter.priority = url.searchParams.get("priority");
  if (q.q) {
    const rx = new RegExp(q.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ subject: rx }, { "customer.name": rx }, { "customer.phone": rx }, { "customer.email": rx }];
  }
  const [items, total] = await Promise.all([
    Ticket.find(filter).sort({ createdAt: -1 }).skip(q.skip).limit(q.limit).lean(),
    Ticket.countDocuments(filter),
  ]);
  return ok(paged(items, total, q));
}

export async function POST(req: Request) {
  await boot();
  const g = await guard("support");
  if ("error" in g) return err(g.error, g.status);
  const b = await readJson<Record<string, unknown>>(req);
  const subject = String(b.subject || "").trim();
  if (!subject) return err("Subject প্রয়োজন", 422);
  const customer = (b.customer || {}) as Record<string, unknown>;
  const doc = await Ticket.create({
    subject,
    customer: {
      name: String(customer.name || ""),
      email: String(customer.email || ""),
      phone: String(customer.phone || ""),
    },
    message: String(b.message || ""),
    priority: ["low", "normal", "high", "urgent"].includes(String(b.priority)) ? String(b.priority) : "normal",
    status: "open",
    replies: [],
  });
  await audit(g.admin, "ticket.create", "Ticket", String(doc._id), subject);
  return ok(doc, 201);
}
