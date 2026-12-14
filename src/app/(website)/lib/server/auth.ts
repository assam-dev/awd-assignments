// JWT helpers (server only).

import jwt from "jsonwebtoken";
import { ConfigError } from "./db";

function secret() {
  const value = process.env.JWT_SECRET;
  if (!value || value.length < 16) throw new ConfigError("JWT_SECRET is missing or too short. Set a long random value in .env.local (see .env.example).");
  return value;
}

export function signToken(userId: string) {
  const expiresIn = (process.env.JWT_EXPIRES_IN || "7d") as jwt.SignOptions["expiresIn"];
  return jwt.sign({}, secret(), { subject: userId, expiresIn, algorithm: "HS256" });
}

// Returns the user id stored in the token, or null if the token is missing, forged or expired.
export function userIdFromRequest(req: Request): string | null {
  const header = req.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) return null;
  try {
    const payload = jwt.verify(token, secret(), { algorithms: ["HS256"] });
    return typeof payload === "object" && typeof payload.sub === "string" ? payload.sub : null;
  } catch (err) {
    if (err instanceof ConfigError) throw err;
    return null;
  }
}
