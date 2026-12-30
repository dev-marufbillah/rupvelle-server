import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { AdminUser, can, type Role } from "./models";

/**
 * Admin authentication — bcrypt password hashes + signed JWT in an
 * httpOnly cookie. AUTH_SECRET must be set in production; in
 * non-production a clearly-labelled dev fallback is used so local
 * development works without extra setup.
 */

export const AUTH_COOKIE = "rv_admin";

export interface SessionAdmin {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(
  password: string,
  hash: string,
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

function secretKey(): Uint8Array {
  const s = process.env.AUTH_SECRET?.trim();
  if (s) return new TextEncoder().encode(s);
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET is not configured on the server");
  }
  return new TextEncoder().encode("rupvelle-dev-secret-change-in-production");
}

export async function signToken(admin: SessionAdmin): Promise<string> {
  return new SignJWT({ email: admin.email, role: admin.role, name: admin.name })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(admin.id)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secretKey());
}

export async function verifyToken(token: string): Promise<SessionAdmin | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey());
    if (typeof payload.sub !== "string") return null;
    // Re-load from DB so deactivated admins lose access immediately.
    const user = await AdminUser.findById(payload.sub).lean();
    if (!user || !user.active) return null;
    return {
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role as Role,
    };
  } catch {
    return null;
  }
}

export async function getSessionAdmin(): Promise<SessionAdmin | null> {
  const store = await cookies();
  const token = store.get(AUTH_COOKIE)?.value;
  if (!token) return null;
  return verifyToken(token);
}

export type GuardResult =
  | { admin: SessionAdmin }
  | { error: string; status: number };

/**
 * Route guard: resolves the session and (optionally) checks the
 * RBAC module permission. Permissions are always enforced here on
 * the server — never only in the UI.
 */
export async function guard(module?: string): Promise<GuardResult> {
  const admin = await getSessionAdmin();
  if (!admin) return { error: "লগইন প্রয়োজন (Login required)", status: 401 };
  if (module && !can(admin.role, module)) {
    return { error: "এই কাজের অনুমতি আপনার নেই (Forbidden)", status: 403 };
  }
  return { admin };
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  };
}
