import bcrypt from "bcryptjs";
import { connectDB } from "@/src/app/(website)/lib/server/db";
import { User, publicUser } from "@/src/app/(website)/lib/server/models/User";
import { failure, json, readBody } from "@/src/app/(website)/lib/server/http";
import { normalizeContact, normalizeEmail, text, validateRegister } from "@/src/app/(website)/lib/validation";

export const runtime = "nodejs";

// POST /api/auth/register  { name, contactNo, email, password }
export async function POST(req: Request) {
  const body = await readBody(req);
  if (body === null || typeof body !== "object") return json(400, { message: "Invalid request." });

  // 1. Validate every input BEFORE touching the database.
  const errors = validateRegister(body);
  if (Object.keys(errors).length > 0) return json(400, { message: "Please fix the highlighted fields.", errors });

  const email = normalizeEmail(text(body, "email"));
  const emailTaken = { message: "An account with this email already exists.", errors: { email: "This email is already registered." } };

  try {
    await connectDB();
    await User.init(); // makes sure the unique email index exists

    if (await User.exists({ email })) return json(409, emailTaken);

    // 2. Store only a bcrypt hash of the password.
    const password = await bcrypt.hash(text(body, "password"), 10);
    const user = await User.create({
      name: text(body, "name").trim(),
      contactNo: normalizeContact(text(body, "contactNo")),
      email,
      password,
    });
    return json(201, { message: "Account created. Please log in.", user: publicUser(user) });
  } catch (err) {
    // Two requests with the same email at the same moment: MongoDB's unique index rejects the second.
    if (typeof err === "object" && err !== null && (err as { code?: number }).code === 11000) return json(409, emailTaken);
    return failure(err);
  }
}
