"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Card from "./Card";
import PageTitle from "./PageTitle";
import PageLoading from "./PageLoading";
import Field, { primaryButton, secondaryButton } from "./Field";
import { api, clearSession, setSession, useAuth } from "../../lib/auth";
import { validateLogin, type FieldErrors } from "../../lib/validation";

export default function LoginForm({ justRegistered }: { justRegistered: boolean }) {
  const router = useRouter();
  const auth = useAuth();
  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!auth.ready) return <PageLoading />;

  const set = (key: keyof typeof form) => (value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: "" }));
  };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage("");

    // 1. Validate the input.
    const found = validateLogin(form);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    // 2. The server checks email and password against the database.
    setBusy(true);
    const res = await api("/api/auth/login", { body: form });
    setBusy(false);

    if (res.ok && res.data.token && res.data.user) {
      // 3. Keep the JWT in localStorage BEFORE going to the dashboard.
      setSession(res.data.token, res.data.user);
      router.push("/dashboard");
      return;
    }
    if (res.data.errors) setErrors(res.data.errors);
    setMessage(res.data.message || "Login failed. Please try again.");
  }

  return (
    <div className="mx-auto max-w-md">
      <PageTitle title="Login" subtitle="Sign in to open your dashboard." />
      <Card>
        {auth.token ? (
          <div>
            <p className="text-sm">
              You are already logged in{auth.user ? <> as <b>{auth.user.name}</b></> : ""}.
            </p>
            <div className="mt-4 flex gap-3">
              <button type="button" className={primaryButton} onClick={() => router.push("/dashboard")}>Open dashboard</button>
              <button type="button" className={secondaryButton} onClick={clearSession}>Logout</button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            {justRegistered && (
              <p role="status" className="mb-4 rounded-lg bg-emerald-50 p-3 text-sm font-semibold text-emerald-800">
                Registration successful. Please log in.
              </p>
            )}
            <Field label="Email" type="email" value={form.email} onChange={set("email")} error={errors.email} autoComplete="email" required />
            <Field label="Password" type={showPassword ? "text" : "password"} value={form.password} onChange={set("password")} error={errors.password} autoComplete="current-password" required />
            <label className="mb-4 flex items-center gap-2 text-sm text-slate-600">
              <input type="checkbox" checked={showPassword} onChange={(e) => setShowPassword(e.target.checked)} />
              Show password
            </label>
            {message && <p role="alert" className="mb-4 text-sm font-semibold text-red-700">{message}</p>}
            <button type="submit" disabled={busy} className={`${primaryButton} w-full`}>
              {busy ? "Signing in…" : "Login"}
            </button>
            <p className="mt-4 text-center text-sm text-slate-500">
              No account?{" "}
              <Link href="/register" className="font-semibold text-[var(--colorPrimary)] underline">Register</Link>
            </p>
          </form>
        )}
      </Card>
    </div>
  );
}
