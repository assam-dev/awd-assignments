import mongoose, { Schema, type Model } from "mongoose";

export interface UserFields {
  name: string;
  contactNo: string;
  email: string;
  password: string; // bcrypt hash, never the real password
  createdAt?: Date;
}

const userSchema = new Schema<UserFields>(
  {
    name: { type: String, required: true, trim: true },
    contactNo: { type: String, required: true, trim: true },
    // unique: no two accounts can share an email (MongoDB enforces it with an index)
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // select: false -> the hash is only returned when a query asks for it explicitly
    password: { type: String, required: true, select: false },
  },
  { timestamps: true },
);

// "|| model(...)" stops Next.js hot reload from compiling the model twice.
export const User: Model<UserFields> = (mongoose.models.User as Model<UserFields>) || mongoose.model<UserFields>("User", userSchema);

export function publicUser(user: UserFields & { _id: unknown }) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    contactNo: user.contactNo,
    createdAt: user.createdAt ? new Date(user.createdAt).toISOString() : "",
  };
}
