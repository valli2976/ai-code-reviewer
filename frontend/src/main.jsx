import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

async function api(path, options) {
  const res = await fetch(path, options);
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.detail || "Request failed. Is the backend running?");
  return data;
}

function download(r) {
  const text = [`# Code quality report: ${r.filename}`, `Score: ${r.score}/100`, r.summary, "## Issues",
    ...r.issues.map((i) => `- Line ${i.line} [${i.severity}, ${i.category}] ${i.message}`),
    r.optimized_code && `## Suggested code\n\n~~~\n${r.optimized_code}\n~~~`].filter(Boolean).join("\n\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/markdown" }));
  a.download = `${r.filename}-report.md`;
  a.click();
}

function App() {
  const [file, setFile] = useState(null);
  const [useAi, setUseAi] = useState(false);
  const [report, setReport] = useState(null);
  const [history, setHistory] = useState([]);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  const loadHistory = () => api("/api/reviews").then(setHistory).catch((e) => setStatus(e.message));
  useEffect(() => { loadHistory(); }, []);

  async function run(work) {
    setBusy(true); setStatus("Working…");
    try { setReport(await work()); setStatus(""); await loadHistory(); }
    catch (e) { setStatus(e.message); }
    setBusy(false);
  }

  function review() {
    const body = new FormData();
    body.append("file", file);
    body.append("use_ai", useAi);
    run(() => api("/api/reviews", { method: "POST", body }));
  }

  return (
    <main>
      <h1>AI Code Review and Bug Detection</h1>
      <div className="bar">
        <input type="file" accept=".py,.java" onChange={(e) => setFile(e.target.files[0])} />
        <label><input type="checkbox" checked={useAi} onChange={(e) => setUseAi(e.target.checked)} /> AI suggestions</label>
        <button disabled={!file || busy} onClick={review}>Review file</button>
      </div>
      <p role="status">{status}</p>
      {report && (
        <section>
          <h2>{report.filename}: {report.score}/100</h2>
          <p>{report.note} {report.summary}</p>
          {report.issues.length === 0 && <p>No issues found by these checks.</p>}
          <ul>{report.issues.map((i, n) => (
            <li key={n} className={i.severity}>Line {i.line}, {i.category}: {i.message}</li>
          ))}</ul>
          {report.optimized_code && <><h3>Suggested code</h3><pre>{report.optimized_code}</pre></>}
          <button onClick={() => download(report)}>Download report</button>
        </section>
      )}
      <h2>Recent reviews</h2>
      <div className="bar">{history.map((h) => (
        <button key={h.id} disabled={busy} onClick={() => run(() => api(`/api/reviews/${h.id}`))}>{h.filename} ({h.score})</button>
      ))}</div>
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
