import { boot, err, ok, readJson, slugify } from "@/lib/api";
import { guard } from "@/lib/auth";
import { PageContent } from "@/lib/models";
import { audit } from "@/lib/system";

export const runtime = "nodejs";

export async function GET() {
  await boot();
  const g = await guard("content");
  if ("error" in g) return err(g.error, g.status);
  const items = await PageContent.find().sort({ slug: 1 }).lean();
  return ok({ items, total: items.length });
}

export async function POST(req: Request) {
  await boot();
  const g = await guard("content");
  if ("error" in g) return err(g.error, g.status);
  const b = await readJson<Record<string, unknown>>(req);
  const title = String(b.title || "").trim();
  if (!title) return err("Title প্রয়োজন", 422);
  let slug = slugify(String(b.slug || title)) || "page";
  let n = 2;
  while (await PageContent.findOne({ slug }).lean()) slug = (slugify(String(b.slug || title)) || "page") + "-" + n++;
  const doc = await PageContent.create({
    slug, title,
    body: String(b.body || ""),
    status: b.status === "draft" ? "draft" : "published",
  });
  await audit(g.admin, "content.create", "PageContent", String(doc._id), slug);
  return ok(doc, 201);
}

/** Update by slug: PUT {slug, title?, body?, status?} */
export async function PUT(req: Request) {
  await boot();
  const g = await guard("content");
  if ("error" in g) return err(g.error, g.status);
  const b = await readJson<Record<string, unknown>>(req);
  const slug = String(b.slug || "");
  if (!slug) return err("slug প্রয়োজন", 422);
  const doc = await PageContent.findOne({ slug });
  if (!doc) return err("Page পাওয়া যায়নি", 404);
  if (b.title !== undefined) doc.title = String(b.title);
  if (b.body !== undefined) doc.body = String(b.body);
  if (b.status !== undefined) doc.status = b.status === "draft" ? "draft" : "published";
  await doc.save();
  await audit(g.admin, "content.update", "PageContent", slug, doc.title);
  return ok(doc);
}
