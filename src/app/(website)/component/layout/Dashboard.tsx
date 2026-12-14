"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Card from "./Card";
import PageTitle from "./PageTitle";
import PageLoading from "./PageLoading";
import { primaryButton, secondaryButton } from "./Field";
import { api, clearSession, setSession, useAuth } from "../../lib/auth";
import { formatDate } from "../../lib/format";
import { activeProjectOf, projectStats, useDB } from "../../lib/store";

const links = [
  { href: "/projects", name: "Projects", info: "Create and manage projects" },
  { href: "/csv-import", name: "Import", info: "Upload a Google Form CSV and audit" },
  { href: "/batch-progress", name: "Batch Progress", info: "Audit every imported submission" },
  { href: "/admin-review", name: "Review", info: "Check and change the AI marks" },
  { href: "/evaluation-reports", name: "Final Report", info: "Results, Excel and PDF export" },
  { href: "/criteria-builder", name: "Criteria Builder", info: "Rules and weights for marking" },
];

type Status = "checking" | "ok" | "error";

// The dashboard is protected: nothing is shown until the JWT in localStorage has been
// accepted by the server (/api/auth/me). No token, or a wrong / expired one -> login page.
export default function Dashboard() {
  const router = useRouter();
  const auth = useAuth();
  const db = useDB();
  const [status, setStatus] = useState<Status>("checking");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const token = auth.token;

  useEffect(() => {
    if (!auth.ready) return;
    if (!token) {
      router.replace("/login");
      return;
    }
    let cancelled = false;
    api("/api/auth/me", { token }).then((res) => {
      if (cancelled) return;
      if (res.ok && res.data.user) {
        setSession(token, res.data.user); // refresh the saved profile
        setStatus("ok");
      } else if (res.status === 401) {
        clearSession(); // token is forged, expired, or the account was deleted
        router.replace("/login");
      } else {
        setError(res.data.message || "Could not verify your login.");
        setStatus("error");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [auth.ready, token, attempt, router]);

  function logout() {
    clearSession();
    router.replace("/login");
  }

  if (!auth.ready || !token) return <PageLoading />;

  if (status === "error") {
    return (
      <div className="mx-auto max-w-md">
        <Card>
          <h2 className="text-lg font-semibold">Could not open the dashboard</h2>
          <p className="mt-2 text-sm text-red-700">{error}</p>
          <div className="mt-4 flex gap-3">
            <button type="button" className={primaryButton} onClick={() => { setStatus("checking"); setAttempt((a) => a + 1); }}>Try again</button>
            <button type="button" className={secondaryButton} onClick={logout}>Logout</button>
          </div>
        </Card>
      </div>
    );
  }

  if (status !== "ok" || !auth.user) return <p className="py-10 text-center text-sm text-slate-500">Checking your login…</p>;

  const user = auth.user;
  const project = activeProjectOf(db);
  const stats = project ? projectStats(db, project.id) : null;
  const counts = [
    { label: "Projects", value: db.projects.length },
    { label: "Submissions", value: db.submissions.length },
    { label: "Audited", value: db.submissions.filter((s) => s.status === "done").length },
    { label: project ? `Average · ${project.name}` : "Average score", value: stats && stats.average !== null ? `${stats.average}%` : "-" },
  ];

  return (
    <div className="flex flex-col gap-8">
      <PageTitle title={`Welcome, ${user.name}`} subtitle="Your dashboard">
        <button type="button" className={secondaryButton} onClick={logout}>Logout</button>
      </PageTitle>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <h2 className="mb-3 text-lg font-semibold">Your account</h2>
          <dl className="space-y-2 text-sm">
            <div><dt className="text-xs text-slate-500">Name</dt><dd className="font-medium">{user.name}</dd></div>
            <div><dt className="text-xs text-slate-500">Email</dt><dd className="font-medium break-all">{user.email}</dd></div>
            <div><dt className="text-xs text-slate-500">Contact number</dt><dd className="font-medium">{user.contactNo}</dd></div>
            <div><dt className="text-xs text-slate-500">Member since</dt><dd className="font-medium">{formatDate(user.createdAt)}</dd></div>
          </dl>
        </Card>
        <div className="grid grid-cols-2 gap-4 lg:col-span-2">
          {db.ready && counts.map((c) => (
            <Card key={c.label}>
              <div className="text-3xl font-bold">{c.value}</div>
              <div className="truncate text-sm text-slate-500">{c.label}</div>
            </Card>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {links.map((l) => (
          <Link key={l.href} href={l.href}>
            <Card>
              <b>{l.name}</b>
              <p className="mt-1 text-sm text-slate-500">{l.info}</p>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
