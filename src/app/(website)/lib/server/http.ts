// Small helpers for API route responses (server only).

import { ConfigError } from "./db";

export function json(status: number, body: Record<string, unknown>) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function readBody(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return null;
  }
}

// Turns an unexpected error into a safe response (no stack traces or secrets for the user).
export function failure(err: unknown) {
  if (err instanceof ConfigError) {
    console.error("[config]", err.message);
    return json(500, { message: err.message });
  }
  const name = err instanceof Error ? err.name : "";
  if (/ServerSelection|MongoNetwork|MongoParseError|MongooseServerSelection/.test(name) || (err instanceof Error && /ECONNREFUSED|querySrv|ENOTFOUND/.test(err.message))) {
    console.error("[mongodb]", err);
    return json(503, { message: "Cannot connect to the database. Make sure MongoDB is running and MONGODB_URI is correct." });
  }
  console.error("[api]", err);
  return json(500, { message: "Something went wrong on the server. Please try again." });
}
