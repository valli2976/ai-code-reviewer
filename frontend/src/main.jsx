import { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

async function api(path, options) {
  const res = await fetch(path, options);
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) {
    throw new Error(data?.detail || "Request failed. Is the backend running?");
  }
  return data;
}

function download(report) {
  const text = [
    `# Code quality report: ${report.filename}`,
    `Score: ${report.score}/100`,
    report.summary,
    "## Issues",
    ...report.issues.map((i) => `- Line ${i.line} [${i.severity}, ${i.category}] ${i.message}`),
    report.optimized_code && `## Suggested code\n\n~~~\n${report.optimized_code}\n~~~`,
  ].filter(Boolean).join("\n\n");

  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type: "text/markdown" }));
  link.download = `${report.filename}-report.md`;
  link.click();
  URL.revokeObjectURL(link.href);
}

function Icon({ name }) {
  const paths = {
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/></>,
    code: <><path d="m16 18 6-6-6-6M8 6l-6 6 6 6m6-14-4 20"/></>,
    upload: <><path d="M12 16V4m-5 5 5-5 5 5"/><path d="M20 16.5v3A1.5 1.5 0 0 1 18.5 21h-13A1.5 1.5 0 0 1 4 19.5v-3"/></>,
    sun: <><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></>,
    moon: <path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z"/>,
    file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8m-8 4h8"/></>,
    clock: <><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></>,
    download: <><path d="M12 3v12m-5-5 5 5 5-5"/><path d="M5 21h14"/></>,
    check: <path d="m5 12 4 4L19 6"/>,
    alert: <><path d="M10.3 3.9 2.4 18a2 2 0 0 0 1.8 3h15.6a2 2 0 0 0 1.8-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4m0 4h.01"/></>,
    spark: <><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z"/><path d="m19 14 1 2.5 2.5 1-2.5 1L19 21l-1-2.5-2.5-1 2.5-1L19 14Z"/></>,
    arrow: <><path d="M7 17 17 7M7 7h10v10"/></>,
  };
  return <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] || paths.code}</svg>;
}

function Severity({ value }) {
  return <span className={`severity ${String(value || "low").toLowerCase()}`}>{value || "low"}</span>;
}

function App() {
  const [file, setFile] = useState(null);
  const [useAi, setUseAi] = useState(false);
  const [report, setReport] = useState(null);
  const [history, setHistory] = useState([]);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem("reviewer-theme") || "dark");
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem("reviewer-theme", theme);
  }, [theme]);

  const loadHistory = () => api("/api/reviews").then(setHistory).catch((e) => setStatus(e.message));
  useEffect(() => { loadHistory(); }, []);

  const counts = useMemo(() => {
    const issues = report?.issues || [];
    return {
      total: issues.length,
      high: issues.filter((i) => i.severity === "high").length,
      medium: issues.filter((i) => i.severity === "medium").length,
      low: issues.filter((i) => i.severity === "low").length,
    };
  }, [report]);

  async function run(work) {
    setBusy(true);
    setStatus("Analyzing your code…");
    try {
      const result = await work();
      setReport(result);
      setStatus("");
      await loadHistory();
    } catch (e) {
      setStatus(e.message);
    } finally {
      setBusy(false);
    }
  }

  function review() {
    if (!file) return;
    const body = new FormData();
    body.append("file", file);
    body.append("use_ai", useAi);
    run(() => api("/api/reviews", { method: "POST", body }));
  }

  function chooseFile(nextFile) {
    if (!nextFile) return;
    const ext = nextFile.name.split(".").pop().toLowerCase();
    if (!["py", "java"].includes(ext)) {
      setStatus("Please choose a Python (.py) or Java (.java) file.");
      return;
    }
    if (nextFile.size > 100000) {
      setStatus("The selected file is larger than 100 KB.");
      return;
    }
    setFile(nextFile);
    setStatus("");
  }

  const scoreTone = report?.score >= 80 ? "good" : report?.score >= 50 ? "medium" : "poor";

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="AI Code Reviewer home">
          <span className="brand-mark"><Icon name="code" /></span>
          <span>Code<span className="brand-accent">Lens</span><small>AI CODE REVIEWER</small></span>
        </a>
        <nav className="top-nav"><a href="#analyzer">Analyzer</a><a href="#history">Recent reviews</a></nav>
        <button className="theme-toggle" onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-label="Toggle theme">
          <Icon name={theme === "dark" ? "sun" : "moon"} /><span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>
        </button>
      </header>

      <main className="page">
        <section className="hero">
          <div className="eyebrow"><span className="pulse-dot" /> INTELLIGENT STATIC ANALYSIS</div>
          <h1>Write better code.<br /><span>Ship with confidence.</span></h1>
          <p className="hero-copy">Find bugs, security risks and code quality issues before they reach production. Upload a Python or Java file to get started.</p>
          <div className="hero-points"><span><Icon name="shield" /> Security-focused checks</span><span><Icon name="check" /> Actionable findings</span><span><Icon name="spark" /> Optional AI insights</span></div>
        </section>

        <section className="workspace" id="analyzer">
          <div className="section-heading">
            <div><span className="section-kicker">01 / ANALYZE</span><h2>Start a code review</h2><p>Upload a source file and let CodeLens inspect it.</p></div>
            <span className="supported">.PY <i /> .JAVA <i /> MAX 100 KB</span>
          </div>

          <div className={`upload-zone ${dragging ? "dragging" : ""} ${file ? "has-file" : ""}`}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); chooseFile(e.dataTransfer.files?.[0]); }}>
            <input id="code-file" type="file" accept=".py,.java" onChange={(e) => chooseFile(e.target.files?.[0])} />
            <label htmlFor="code-file" className="upload-content">
              <span className="upload-icon"><Icon name="upload" /></span>
              <strong>{file ? file.name : "Drop your code file here"}</strong>
              <span>{file ? `${(file.size / 1024).toFixed(1)} KB · Ready to review` : "or click to browse from your computer"}</span>
              <em>{file ? "Choose a different file" : "Browse files"}</em>
            </label>
          </div>

          <div className="review-controls">
            <label className="ai-option">
              <input type="checkbox" checked={useAi} onChange={(e) => setUseAi(e.target.checked)} />
              <span className="custom-check"><Icon name="check" /></span>
              <span><b>Include AI suggestions</b><small>Optional Claude-powered summary and suggested code</small></span>
              <span className="optional-tag">OPTIONAL</span>
            </label>
            <button className="primary-button" disabled={!file || busy} onClick={review}>
              {busy ? <span className="spinner" /> : <Icon name="spark" />}
              {busy ? "Reviewing…" : "Review code"}
              {!busy && <Icon name="arrow" />}
            </button>
          </div>
          {status && <div className={`status-message ${busy ? "working" : "error"}`} role="status">{busy && <span className="spinner" />}{status}</div>}
        </section>

        {report && (
          <section className="results-section">
            <div className="section-heading">
              <div><span className="section-kicker">02 / RESULTS</span><h2>Review overview</h2><p>Analysis results for <b>{report.filename}</b></p></div>
              <button className="outline-button" onClick={() => download(report)}><Icon name="download" /> Download report</button>
            </div>

            <div className="score-layout">
              <div className={`score-card ${scoreTone}`}>
                <span className="card-label">CODE QUALITY SCORE</span>
                <div className="score-number">{report.score}<small>/100</small></div>
                <div className="score-track"><span style={{ width: `${report.score}%` }} /></div>
                <p>{report.score >= 80 ? "Looking good. Keep up the quality work." : report.score >= 50 ? "Some improvements are recommended." : "Review the high-priority findings below."}</p>
              </div>
              <div className="metric-card"><span className="metric-icon total"><Icon name="file" /></span><b>{counts.total}</b><small>Total findings</small></div>
              <div className="metric-card"><span className="metric-icon high"><Icon name="alert" /></span><b>{counts.high}</b><small>High severity</small></div>
              <div className="metric-card"><span className="metric-icon medium"><Icon name="alert" /></span><b>{counts.medium}</b><small>Medium severity</small></div>
              <div className="metric-card"><span className="metric-icon low"><Icon name="check" /></span><b>{counts.low}</b><small>Low severity</small></div>
            </div>

            {report.note && <div className="info-note"><Icon name="spark" />{report.note}</div>}
            {report.summary && <div className="summary-card"><span className="section-kicker">AI SUMMARY</span><p>{report.summary}</p></div>}

            <div className="findings-card">
              <div className="findings-heading"><div><h3>Findings</h3><p>Issues detected by the analyzer</p></div><span>{counts.total} FOUND</span></div>
              {report.issues.length === 0 ? <div className="empty-state"><span className="success-icon"><Icon name="check" /></span><b>No issues found</b><p>The configured checks did not detect any issues in this file.</p></div> :
                <div className="issue-list">{report.issues.map((issue, index) => (
                  <article className="issue-item" key={`${issue.line}-${index}`}>
                    <div className="issue-line">L{issue.line}</div>
                    <div className="issue-body"><div className="issue-meta"><Severity value={issue.severity} /><span>{issue.category}</span></div><p>{issue.message}</p></div>
                  </article>
                ))}</div>}
            </div>

            {report.optimized_code && <div className="code-suggestion"><div className="findings-heading"><div><h3>Suggested code</h3><p>AI-generated suggestion — review before using.</p></div><button className="text-button" onClick={() => navigator.clipboard?.writeText(report.optimized_code)}>Copy code</button></div><pre><code>{report.optimized_code}</code></pre></div>}
          </section>
        )}

        <section className="history-section" id="history">
          <div className="section-heading"><div><span className="section-kicker">03 / HISTORY</span><h2>Recent reviews</h2><p>Reopen a previous report from this deployment.</p></div><span className="history-count">{history.length} / 20 SAVED</span></div>
          {history.length === 0 ? <div className="history-empty"><Icon name="clock" /><span>No reviews yet. Your recent reports will appear here.</span></div> :
            <div className="history-list">{history.map((item) => (
              <button className="history-item" key={item.id} disabled={busy} onClick={() => run(() => api(`/api/reviews/${item.id}`))}>
                <span className="history-file"><Icon name="file" /><span><b>{item.filename}</b><small>Review #{item.id}</small></span></span>
                <span className={`history-score ${item.score >= 80 ? "good" : item.score >= 50 ? "mid" : "bad"}`}>{item.score}<small>/100</small></span>
                <Icon name="arrow" />
              </button>
            ))}</div>}
        </section>

        <footer className="footer"><span className="footer-brand"><Icon name="shield" /> CodeLens</span><span>Built for cleaner, safer code.</span><span>Python · Java · Static analysis</span></footer>
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
