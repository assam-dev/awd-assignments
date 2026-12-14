import bcrypt from "bcryptjs";
import { connectDB } from "@/src/app/(website)/lib/server/db";
import { User, publicUser } from "@/src/app/(website)/lib/server/models/User";
import { signToken } from "@/src/app/(website)/lib/server/auth";
import { failure, json, readBody } from "@/src/app/(website)/lib/server/http";
import { normalizeEmail, text, validateLogin } from "@/src/app/(website)/lib/validation";

export const runtime = "nodejs";

// A real bcrypt hash of a random string. Used when the email does not exist, so a
// wrong email and a wrong password take the same time to answer.
const DUMMY_HASH = "$2b$10$CwTycUXWue0Thq9StjUM0uJ8.4PjQ5Z3rZ7yQ2n9m0Y5F6o1sV8b6";

// POST /api/auth/login  { email, password }
export async function POST(req: Request) {
  const body = await readBody(req);
  if (body === null || typeof body !== "object") return json(400, { message: "Invalid request." });

  // 1. Validate the input.
  const errors = validateLogin(body);
  if (Object.keys(errors).length > 0) return json(400, { message: "Please fix the highlighted fields.", errors });

  try {
    await connectDB();

    // 2. Look the user up in MongoDB and compare the password with the saved hash.
    const user = await User.findOne({ email: normalizeEmail(text(body, "email")) }).select("+password").lean();
    const correct = await bcrypt.compare(text(body, "password"), user?.password ?? DUMMY_HASH);
    if (!user || !correct) return json(401, { message: "Invalid email or password." });

    // 3. Correct -> create the JWT. The browser keeps it in localStorage.
    return json(200, { message: "Login successful.", token: signToken(String(user._id)), user: publicUser(user) });
  } catch (err) {
    return failure(err);
  }
}
