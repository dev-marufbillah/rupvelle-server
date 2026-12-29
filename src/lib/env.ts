/**
 * Server-only environment names (values live in Vercel env vars / local .env, never in git).
 * Importing this file into client code is forbidden — it references secret names only as a checklist.
 */
export const requiredServerEnv = [
  "MONGODB_URI",
  "AUTH_SECRET",
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
  "CLIENT_URL",
  "SERVER_URL",
] as const;

export type RequiredServerEnv = (typeof requiredServerEnv)[number];

export function assertServerEnv(): void {
  const missing = requiredServerEnv.filter((key) => !process.env[key]);
  if (missing.length > 0) {
    throw new Error(
      "Missing required server environment variables: " + missing.join(", "),
    );
  }
}
