import { connectDB } from "@/src/app/(website)/lib/server/db";
import { User, publicUser } from "@/src/app/(website)/lib/server/models/User";
import { userIdFromRequest } from "@/src/app/(website)/lib/server/auth";
import { failure, json } from "@/src/app/(website)/lib/server/http";

export const runtime = "nodejs";

// GET /api/auth/me   (header: Authorization: Bearer <token>)
// The dashboard calls this to prove the token is real, not expired, and the user still exists.
export async function GET(req: Request) {
  try {
    const id = userIdFromRequest(req);
    if (!id) return json(401, { message: "Please log in again." });

    await connectDB();
    const user = await User.findById(id).lean().catch(() => null); // bad id format -> null
    if (!user) return json(401, { message: "Account not found. Please log in again." });
    return json(200, { user: publicUser(user) });
  } catch (err) {
    return failure(err);
  }
}
