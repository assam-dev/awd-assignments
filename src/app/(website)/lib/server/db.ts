// MongoDB connection (server only). The connection is created once and reused,
// so hot reload in "npm run dev" does not open a new connection on every request.

import mongoose from "mongoose";

export class ConfigError extends Error {}

type Cache = { promise: Promise<typeof mongoose> | null };
const globalCache = globalThis as unknown as { __mongooseCache?: Cache };
const cache: Cache = (globalCache.__mongooseCache ??= { promise: null });

export async function connectDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new ConfigError("MONGODB_URI is not set. Add it to the .env.local file (see .env.example).");

  if (!cache.promise) {
    cache.promise = mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 }).catch((err) => {
      cache.promise = null; // allow a retry on the next request once MongoDB is running
      throw err;
    });
  }
  return cache.promise;
}
