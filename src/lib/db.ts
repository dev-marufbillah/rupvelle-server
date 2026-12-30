import mongoose from "mongoose";

/**
 * MongoDB connection — single code path via Mongoose.
 *
 * - If MONGODB_URI is set → real MongoDB (MongoDB Atlas in production).
 * - If not set (local demo / QA only) → mongodb-memory-server, an
 *   in-memory MongoDB. The admin UI labels this mode clearly as
 *   "Demo in-memory DB" so it is never mistaken for persistent data.
 *   Set MONGODB_URI in the server environment for production.
 */

type DbMode = "mongodb" | "memory-demo";

interface DbCache {
  promise: Promise<typeof mongoose> | null;
  mode: DbMode;
  memoryServer: { stop: () => Promise<unknown> } | null;
}

const globalForDb = globalThis as unknown as { __rvDb?: DbCache };

function cache(): DbCache {
  if (!globalForDb.__rvDb) {
    globalForDb.__rvDb = { promise: null, mode: "memory-demo", memoryServer: null };
  }
  return globalForDb.__rvDb;
}

export function dbMode(): DbMode {
  return cache().mode;
}

export async function connectDb(): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === 1) return mongoose;
  const c = cache();
  if (c.promise) return c.promise;

  c.promise = (async () => {
    const uri = process.env.MONGODB_URI?.trim();
    if (uri) {
      c.mode = "mongodb";
      await mongoose.connect(uri, { maxPoolSize: 10 });
    } else {
      c.mode = "memory-demo";
      const { MongoMemoryServer } = await import("mongodb-memory-server");
      const mem = await MongoMemoryServer.create();
      c.memoryServer = mem;
      await mongoose.connect(mem.getUri("rupvelle"));
    }
    return mongoose;
  })();

  try {
    return await c.promise;
  } catch (e) {
    c.promise = null;
    throw e;
  }
}
