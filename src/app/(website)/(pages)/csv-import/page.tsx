"use client";

import { useState } from "react";
import Card from "@/src/app/(website)/component/layout/Card";
import Badge from "@/src/app/(website)/component/layout/Badge";
import PageTitle from "@/src/app/(website)/component/layout/PageTitle";
import LinkButton from "@/src/app/(website)/component/layout/LinkButton";
import EmptyState from "@/src/app/(website)/component/layout/EmptyState";
import PageLoading from "@/src/app/(website)/component/layout/PageLoading";
import ProjectPicker from "@/src/app/(website)/component/layout/ProjectPicker";
import GithubSettings from "@/src/app/(website)/component/layout/GithubSettings";
import CsvPreview from "@/src/app/(website)/component/layout/CsvPreview";
import RepoAuditResult from "@/src/app/(website)/component/layout/RepoAuditResult";
import { inputClass, primaryButton, secondaryButton } from "@/src/app/(website)/component/layout/Field";
import { parseCsv, type CsvData } from "@/src/app/(website)/lib/csv";
import { parseGithubUrl } from "@/src/app/(website)/lib/githubAudit";
import { scoreSubmission } from "@/src/app/(website)/lib/evaluate";
import { activeProjectOf, importSubmissions, runAudit, runQueue, stopQueue, STATUS_INFO, useDB } from "@/src/app/(website)/lib/store";

// Guess a column by its header name.
function findColumn(headers: string[], words: string[]) {
  return headers.findIndex((h) => words.some((w) => h.toLowerCase().includes(w)));
}

// Pick the column that has the most GitHub links in it.
function findLinkColumn(csv: CsvData) {
  let best = -1;
  let bestCount = 0;
  csv.headers.forEach((_, col) => {
    const count = csv.rows.filter((r) => parseGithubUrl(r[col] || "")).length;
    if (count > bestCount) {
      best = col;
      bestCount = count;
    }
  });
  return best >= 0 ? best : findColumn(csv.headers, ["github", "repo", "link", "url"]);
}

type ImportSummary = { added: number; updated: number; attention: number; ids: string[] };

export default function CsvImportPage() {
  const db = useDB();
  const [fileName, setFileName] = useState("");
  const [csv, setCsv] = useState<CsvData | null>(null);
  const [fileError, setFileError] = useState("");
  const [nameCol, setNameCol] = useState(-1);
  const [rollCol, setRollCol] = useState(-1);
  const [emailCol, setEmailCol] = useState(-1);
  const [linkCol, setLinkCol] = useState(-1);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [inputKey, setInputKey] = useState(0);

  if (!db.ready) return <PageLoading />;
  const project = activeProjectOf(db);

  function loadCsvText(text: string, name: string) {
    const data = parseCsv(text);
    setSummary(null);
    setFileName(name);
    if (data.headers.length === 0 || data.rows.length === 0) {
      setCsv(null);
      setFileError("This CSV is empty or has only a header row.");
      return;
    }
    setFileError("");
    setCsv(data);
    setNameCol(findColumn(data.headers, ["name"]));
    setRollCol(findColumn(data.headers, ["roll", "reg", "student id", "enrol"]));
    setEmailCol(findColumn(data.headers, ["email", "e-mail"]));
    setLinkCol(findLinkColumn(data));
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".csv")) {
      setCsv(null);
      setFileName(file.name);
      setFileError("Please choose a .csv file (Google Form → Responses → ⋮ → Download responses).");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => loadCsvText(String(reader.result || ""), file.name);
    reader.onerror = () => setFileError("Could not read this file.");
    reader.readAsText(file);
  }

  function reset() {
    setCsv(null);
    setFileName("");
    setFileError("");
    setSummary(null);
    setInputKey((k) => k + 1);
  }

  const cell = (row: string[], col: number) => (col >= 0 ? (row[col] || "").trim() : "");
  const repoRows = csv && linkCol >= 0 ? csv.rows.map((row, index) => ({ row, index })).filter((r) => parseGithubUrl(r.row[linkCol] || "")) : [];
  const first = repoRows[0];

  async function importAndAudit() {
    if (!csv || !project) return;
    const rows = csv.rows.map((row, i) => ({
      studentName: cell(row, nameCol),
      roll: cell(row, rollCol),
      email: cell(row, emailCol),
      repoUrl: cell(row, linkCol),
      csvRow: i + 1,
    }));
    const result = importSubmissions(project.id, rows);
    const ids = Array.from(new Set(result.ids)); // a student listed twice in the CSV is one record
    setSelectedId(null);
    setSummary({ added: result.added, updated: result.updated, attention: rows.filter((r) => !parseGithubUrl(r.repoUrl)).length, ids });
    await runQueue(project.id, false, ids); // audit EVERY imported student, one after another
  }

  function columnSelect(label: string, value: number, onChange: (v: number) => void) {
    return (
      <label className="text-sm text-slate-600">
        {label}
        <select className={inputClass} value={value} disabled={Boolean(summary)} onChange={(e) => onChange(Number(e.target.value))}>
          <option value={-1}>(not in file)</option>
          {csv?.headers.map((h, i) => (
            <option key={h + i} value={i}>{h || `Column ${i + 1}`}</option>
          ))}
        </select>
      </label>
    );
  }

  // Everything below is about the students of THIS import.
  const batch = summary ? summary.ids.map((id) => db.submissions.find((x) => x.id === id)).filter((x): x is NonNullable<typeof x> => Boolean(x)) : [];
  const count = (status: string) => batch.filter((x) => x.status === status).length;
  const doneCount = count("done");
  const failedCount = count("failed");
  const queuedCount = count("queued") + count("running");
  const attentionCount = count("attention");
  const processed = doneCount + failedCount + attentionCount;
  const percent = batch.length ? Math.round((processed / batch.length) * 100) : 0;
  const running = db.batchRunning;
  // The student whose full result is shown: the one clicked, otherwise the first audited.
  const selected = batch.find((x) => x.id === selectedId && x.status === "done") ?? batch.find((x) => x.status === "done");
  const selectedScore = selected ? scoreSubmission(selected, project ?? undefined) : null;
  const selectedLabel = selected ? [selected.studentName, selected.roll && `Roll no. ${selected.roll}`].filter(Boolean).join(", ") : "";

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Import Submissions" subtitle="Upload the CSV downloaded from Google Forms. Every student's GitHub repository is audited on this page." />

      {!project ? (
        <EmptyState title="No project yet" text="Submissions are imported into a project. Create a project and its criteria first." href="/projects/new" action="Create project" />
      ) : (
        <>
          <div className="-mb-6">
            <ProjectPicker />
          </div>
          {project.criteria.length === 0 && (
            <Card>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-amber-800">
                  <b>{project.name}</b> has no criteria yet. You can still import and audit, but marks are calculated only after you add criteria.
                </p>
                <LinkButton href="/criteria-builder" text="Add criteria" outline />
              </div>
            </Card>
          )}

          {/* Step 1: upload */}
          <Card>
            <p className="mb-1 font-semibold">1. Choose the Google Forms CSV</p>
            <p className="mb-3 text-sm text-slate-500">The file needs a column with a GitHub repository link, e.g. https://github.com/user/project</p>
            <div className="flex flex-wrap items-center gap-4">
              <input key={inputKey} type="file" accept=".csv,text/csv" className="text-sm" onChange={handleFileChange} />
              {(csv || fileError) && (
                <button type="button" onClick={reset} className={secondaryButton}>
                  Clear
                </button>
              )}
            </div>
            {fileError && <p className="mt-3 text-sm font-semibold text-red-700">{fileError}</p>}
          </Card>

          {csv && (
            <>
              {/* Step 2: what the system understood */}
              <Card>
                <h2 className="text-lg mb-1 font-semibold">2. Map columns</h2>
                <p className="mb-3 text-sm text-slate-500">Columns were detected automatically. Change them if something is wrong.</p>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {columnSelect("Student name", nameCol, setNameCol)}
                  {columnSelect("Roll number", rollCol, setRollCol)}
                  {columnSelect("Email", emailCol, setEmailCol)}
                  {columnSelect("GitHub repository link", linkCol, setLinkCol)}
                </div>
              </Card>

              <CsvPreview fileName={fileName} csv={csv} nameCol={nameCol} rollCol={rollCol} linkCol={linkCol} />

              {/* Step 3: import + the one repository to audit */}
              <Card>
                <h2 className="text-lg mb-3 font-semibold">3. Import and audit</h2>
                {first ? (
                  <>
                    <p className="mb-3 text-sm text-slate-600">
                      All {csv.rows.length} row(s) will be saved to <b>{project.name}</b>. Every student with a GitHub link is audited, one after another. First one:
                    </p>
                    <div className="grid gap-3 sm:grid-cols-4">
                      <div><p className="text-xs text-slate-500">CSV row</p><p className="font-medium">{first.index + 1}</p></div>
                      <div><p className="text-xs text-slate-500">Student</p><p className="font-medium">{cell(first.row, nameCol) || "-"}</p></div>
                      <div><p className="text-xs text-slate-500">Roll no.</p><p className="font-medium">{cell(first.row, rollCol) || "-"}</p></div>
                      <div>
                        <p className="text-xs text-slate-500">Repository</p>
                        <p className="font-medium break-all">{parseGithubUrl(first.row[linkCol])?.owner}/{parseGithubUrl(first.row[linkCol])?.repo}</p>
                      </div>
                    </div>
                    <p className="mt-3 text-sm text-slate-500">
                      {repoRows.length} GitHub link(s) found in {csv.rows.length} row(s). Each audit makes 5 GitHub requests; without a token GitHub allows 60 per hour (about 12 audits), so add a token in <b>GitHub settings</b> below for a big class.
                    </p>
                  </>
                ) : (
                  <div className="flex flex-wrap items-center gap-3">
                    <Badge text="No repository" color="red" />
                    <p className="text-sm text-slate-600">No valid GitHub repository link in the selected column. Choose another column above.</p>
                  </div>
                )}
                {!summary && (
                  <button type="button" onClick={importAndAudit} disabled={!first} className={`${primaryButton} mt-4`}>
                    Import {csv.rows.length} submission(s) and audit all
                  </button>
                )}
                {summary && (
                  <div className="mt-4 rounded-lg bg-slate-50 p-3 text-sm text-slate-700">
                    ✔ Imported into <b>{project.name}</b>: {summary.added} new, {summary.updated} updated
                    {summary.attention > 0 && `, ${summary.attention} need attention (missing or non-GitHub link)`}.
                  </div>
                )}
              </Card>
            </>
          )}

          {/* Step 4: results of ALL students, on the same page */}
          {summary && batch.length > 0 && (
            <div className="flex flex-col gap-6">
              <h2 className="text-2xl font-bold">4. Audit results</h2>

              <Card>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <b>{running ? "Auditing students…" : queuedCount > 0 ? "Paused — some students are still waiting" : "Audit finished"}</b>
                  <span className="text-slate-500">Processed {processed} of {batch.length} · {doneCount} audited · {failedCount} failed · {attentionCount} need attention</span>
                </div>
                <div className="h-3 rounded-full bg-slate-200">
                  <div className="h-3 rounded-full bg-[var(--colorPrimary)] transition-all" style={{ width: `${percent}%` }}></div>
                </div>
                <div className="mt-4 flex flex-wrap gap-3">
                  {running && <button type="button" className={secondaryButton} onClick={stopQueue}>Stop after current</button>}
                  {!running && queuedCount > 0 && (
                    <button type="button" className={primaryButton} onClick={() => runQueue(project.id, false, summary.ids)}>Audit remaining ({queuedCount})</button>
                  )}
                  {!running && failedCount > 0 && (
                    <button type="button" className={secondaryButton} onClick={() => runQueue(project.id, true, summary.ids)}>Retry failed ({failedCount})</button>
                  )}
                  {doneCount > 0 && <LinkButton href="/evaluation-reports" text="Open final report" outline />}
                </div>
                {!running && queuedCount > 0 && (
                  <p className="mt-3 text-sm text-amber-800">The audit stopped before every student was done (usually the GitHub request limit). Add a GitHub token in GitHub settings below, then press “Audit remaining”.</p>
                )}
              </Card>

              <Card>
                <p className="mb-2 text-xs text-slate-500">Click “View result” to see the full audit of a student.</p>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-sm">
                    <thead className="text-xs text-slate-500">
                      <tr><th className="p-2">Row</th><th className="p-2">Student</th><th className="p-2">Roll no.</th><th className="p-2">Repository</th><th className="p-2">Status</th><th className="p-2">Score</th><th className="p-2"></th></tr>
                    </thead>
                    <tbody>
                      {batch.map((x) => {
                        const sc = scoreSubmission(x, project ?? undefined);
                        const info = STATUS_INFO[x.status];
                        return (
                          <tr key={x.id} className={`border-t border-slate-100 align-top ${selected?.id === x.id ? "bg-slate-50" : ""}`}>
                            <td className="p-2">{x.csvRow}</td>
                            <td className="p-2 font-medium">{x.studentName || "-"}</td>
                            <td className="p-2">{x.roll || "-"}</td>
                            <td className="max-w-56 p-2">
                              <span className="block truncate" title={x.repoUrl}>{x.repoUrl || "(empty)"}</span>
                              {x.error && <span className="block text-xs text-red-700">{x.error}</span>}
                            </td>
                            <td className="p-2"><Badge text={info.text} color={info.color} /></td>
                            <td className="p-2">{sc && sc.maxPoints ? `${sc.finalPercent}%` : "-"}</td>
                            <td className="p-2">
                              {x.status === "done" && (
                                <button type="button" className="rounded px-2 py-1 text-xs" onClick={() => setSelectedId(x.id)}>View result</button>
                              )}
                              {x.status === "failed" && !running && (
                                <button type="button" className="rounded px-2 py-1 text-xs" onClick={() => runAudit(x.id)}>Retry</button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>

              {selected && selected.facts && selectedScore ? (
                <div>
                  <h3 className="mb-4 text-xl font-bold">Result: {selected.studentName || selected.roll || "student"}</h3>
                  <RepoAuditResult facts={selected.facts} score={selectedScore} student={selectedLabel} />
                  <div className="mt-6 flex flex-wrap gap-3">
                    <LinkButton href={`/admin-review?id=${selected.id}`} text="Review marks" outline />
                    <LinkButton href={`/evaluation-reports/detail?id=${selected.id}`} text="Open full report" />
                  </div>
                </div>
              ) : (
                <Card><p className="text-sm text-slate-600">{running ? "Reading repositories from GitHub… the first result appears here as soon as it is ready." : "No student has been audited successfully yet."}</p></Card>
              )}
            </div>
          )}

          <GithubSettings />
        </>
      )}
    </div>
  );
}
