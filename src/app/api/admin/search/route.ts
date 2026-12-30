import { boot, err, ok } from "@/lib/api";
import { guard } from "@/lib/auth";
import { Customer, Order, Product } from "@/lib/models";

export const runtime = "nodejs";

/** Global topbar search across products, orders and customers. */
export async function GET(req: Request) {
  await boot();
  const g = await guard("dashboard");
  if ("error" in g) return err(g.error, g.status);
  const q = (new URL(req.url).searchParams.get("q") || "").trim();
  if (q.length < 1) return ok({ products: [], orders: [], customers: [] });
  const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  const [products, orders, customers] = await Promise.all([
    Product.find({ $or: [{ name: rx }, { sku: rx }, { nameBn: rx }] })
      .select("name sku salePrice status images")
      .limit(6)
      .lean(),
    Order.find({ $or: [{ orderNo: rx }, { "customer.name": rx }, { "customer.phone": rx }] })
      .select("orderNo customer total status createdAt")
      .sort({ createdAt: -1 })
      .limit(6)
      .lean(),
    Customer.find({ $or: [{ name: rx }, { phone: rx }, { email: rx }] })
      .select("name email phone blocked")
      .limit(6)
      .lean(),
  ]);
  return ok({ products, orders, customers });
}
