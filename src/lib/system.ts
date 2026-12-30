import { headers } from "next/headers";
import { AuditLog, LoginLog, Notification, Setting } from "./models";
import type { SessionAdmin } from "./auth";

/** Best-effort system helpers: audit trail, login history, notifications, KV settings. */

export async function clientIp(): Promise<string> {
  try {
    const h = await headers();
    const fwd = h.get("x-forwarded-for");
    if (fwd) return fwd.split(",")[0]!.trim();
    return h.get("x-real-ip") || "";
  } catch {
    return "";
  }
}

export async function audit(
  actor: SessionAdmin | null,
  action: string,
  entity: string,
  entityId: string,
  details = "",
): Promise<void> {
  try {
    await AuditLog.create({
      actor: actor ? `${actor.name} <${actor.email}>` : "system",
      role: actor?.role ?? "",
      action,
      entity,
      entityId: String(entityId || ""),
      details,
      ip: await clientIp(),
    });
  } catch {
    /* audit must never break the request */
  }
}

export async function loginLog(
  email: string,
  success: boolean,
  reason = "",
): Promise<void> {
  try {
    const h = await headers().catch(() => null);
    await LoginLog.create({
      email,
      success,
      reason,
      ip: await clientIp(),
      userAgent: h?.get("user-agent") || "",
    });
  } catch {
    /* ignore */
  }
}

export async function notify(
  type: string,
  title: string,
  body = "",
  link = "",
): Promise<void> {
  try {
    await Notification.create({ type, title, body, link, read: false });
  } catch {
    /* ignore */
  }
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  try {
    const doc = await Setting.findOne({ key }).lean();
    return (doc?.value as T) ?? fallback;
  } catch {
    return fallback;
  }
}

export async function setSetting(key: string, value: unknown): Promise<void> {
  await Setting.findOneAndUpdate(
    { key },
    { $set: { value } },
    { upsert: true, new: true },
  );
}
