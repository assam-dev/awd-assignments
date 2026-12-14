"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Card from "./Card";
import PageTitle from "./PageTitle";
import Field, { primaryButton } from "./Field";
import { api } from "../../lib/auth";
import { validateRegister, type FieldErrors } from "../../lib/validation";

export default function RegisterForm() {
  const router = useRouter();
  const [form, setForm] = useState({ name: "", contactNo: "", email: "", password: "", confirmPassword: "" });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);

  const set = (key: keyof typeof form) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: "" }));
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");

    // Validate in the browser first, so mistakes are shown immediately.
    const found = validateRegister(form, form.confirmPassword);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setBusy(true);
    const res = await api("/api/auth/register", {
      body: { name: form.name, contactNo: form.contactNo, email: form.email, password: form.password },
    });
    setBusy(false);

    if (res.ok) {
      router.push("/login?registered=1"); // success -> login page
      return;
    }
    // The server validates again; show its field errors or its general message.
    if (res.data.errors) setErrors(res.data.errors);
    setMessage(res.data.message || "Registration failed. Please try again.");
  }

  const passwordType = showPassword ? "text" : "password";

  return (
    <div className="mx-auto max-w-md">
      <PageTitle title="Register" subtitle="Create your account." />
      <Card>
        <form onSubmit={handleSubmit} noValidate>
          <Field label="Full name" value={form.name} onChange={set("name")} error={errors.name} placeholder="Ali Raza" autoComplete="name" required />
          <Field label="Contact number" type="tel" value={form.contactNo} onChange={set("contactNo")} error={errors.contactNo} placeholder="03001234567" autoComplete="tel" required />
          <Field label="Email" type="email" value={form.email} onChange={set("email")} error={errors.email} placeholder="name@example.com" autoComplete="email" required />
          <Field label="Password" type={passwordType} value={form.password} onChange={set("password")} error={errors.password} hint="At least 8 characters, with a letter and a number." autoComplete="new-password" required />
          <Field label="Confirm password" type={passwordType} value={form.confirmPassword} onChange={set("confirmPassword")} error={errors.confirmPassword} autoComplete="new-password" required />
          <label className="mb-4 flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={showPassword} onChange={(e) => setShowPassword(e.target.checked)} />
            Show password
          </label>
          {message && <p role="alert" className="mb-4 text-sm font-semibold text-red-700">{message}</p>}
          <button type="submit" disabled={busy} className={`${primaryButton} w-full`}>
            {busy ? "Creating account…" : "Register"}
          </button>
          <p className="mt-4 text-center text-sm text-slate-500">
            Already registered?{" "}
            <Link href="/login" className="font-semibold text-[var(--colorPrimary)] underline">Login</Link>
          </p>
        </form>
      </Card>
    </div>
  );
}
