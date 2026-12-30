import { boot, err, ok } from "@/lib/api";
import { guard } from "@/lib/auth";
import { dbMode } from "@/lib/db";
import {
  AdminUser, Category, Collection, Coupon, Customer, Media, Notification,
  Order, Product, ReturnRequest, Review, Subscriber, Ticket,
} from "@/lib/models";

export const runtime = "nodejs";

/** System status — booleans only, never secret values. */
export async function GET() {
  await boot();
  const g = await guard("settings");
  if ("error" in g) return err(g.error, g.status);
  const [counts, unread] = await Promise.all([
    Promise.all([
      AdminUser.countDocuments(), Product.countDocuments(), Order.countDocuments(),
      Customer.countDocuments(), Category.countDocuments(), Collection.countDocuments(),
      Coupon.countDocuments(), Review.countDocuments(), ReturnRequest.countDocuments(),
      Ticket.countDocuments(), Media.countDocuments(), Subscriber.countDocuments(),
    ]),
    Notification.countDocuments({ read: false }),
  ]);
  const env = (k: string) => !!process.env[k]?.trim();
  return ok({
    dbMode: dbMode(),
    modeLabel: dbMode() === "mongodb" ? "MongoDB (persistent)" : "Demo in-memory MongoDB (non-persistent — set MONGODB_URI)",
    uptimeSec: Math.round(process.uptime()),
    nodeEnv: process.env.NODE_ENV || "development",
    counts: {
      staff: counts[0], products: counts[1], orders: counts[2], customers: counts[3],
      categories: counts[4], collections: counts[5], coupons: counts[6], reviews: counts[7],
      returns: counts[8], tickets: counts[9], media: counts[10], subscribers: counts[11],
      unreadNotifications: unread,
    },
    env: {
      MONGODB_URI: env("MONGODB_URI"),
      AUTH_SECRET: env("AUTH_SECRET"),
      CLOUDINARY_CLOUD_NAME: env("CLOUDINARY_CLOUD_NAME"),
      CLOUDINARY_API_KEY: env("CLOUDINARY_API_KEY"),
      CLOUDINARY_API_SECRET: env("CLOUDINARY_API_SECRET"),
      CLIENT_URL: env("CLIENT_URL"),
    },
  });
}
