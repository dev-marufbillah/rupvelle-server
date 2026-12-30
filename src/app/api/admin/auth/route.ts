import { cookies } from "next/headers";
import { boot, err, ok, readJson } from "@/lib/api";
import {
  AUTH_COOKIE, getSessionAdmin, sessionCookieOptions, signToken, verifyPassword,
} from "@/lib/auth";
import { AdminUser } from "@/lib/models";
import { loginLog } from "@/lib/system";

export const runtime = "nodejs";

/** GET = current session · POST = login · DELETE = logout */
export async function GET() {
  await boot();
  const admin = await getSessionAdmin();
  if (!admin) return err("লগইন করা হয়নি", 401);
  return ok({ admin });
}

export async function POST(req: Request) {
  await boot();
  const body = await readJson<{ email?: string; password?: string }>(req);
  const email = (body.email || "").trim().toLowerCase();
  const password = body.password || "";
  if (!email || !password) return err("Email ও password দিন", 422);

  const user = await AdminUser.findOne({ email });
  if (!user) {
    await loginLog(email, false, "user-not-found");
    return err("Email বা password ভুল", 401);
  }
  if (!user.active) {
    await loginLog(email, false, "account-deactivated");
    return err("এই অ্যাকাউন্টটি বন্ধ আছে", 403);
  }
  const valid = await verifyPassword(password, user.passwordHash);
  if (!valid) {
    await loginLog(email, false, "wrong-password");
    return err("Email বা password ভুল", 401);
  }

  let token: string;
  try {
    token = await signToken({
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role,
    });
  } catch {
    await loginLog(email, false, "auth-secret-missing");
    return err("Server-এ AUTH_SECRET সেট করা নেই — admin login চালু করতে env সেট করুন।", 500);
  }

  user.lastLoginAt = new Date();
  await user.save();
  await loginLog(email, true);
  const store = await cookies();
  store.set(AUTH_COOKIE, token, sessionCookieOptions());
  return ok({
    admin: { id: String(user._id), name: user.name, email: user.email, role: user.role },
  });
}

export async function DELETE() {
  const store = await cookies();
  store.delete(AUTH_COOKIE);
  return ok({ loggedOut: true });
}
