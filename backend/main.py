from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.staticfiles import StaticFiles
from sqlalchemy import select
from sqlalchemy.orm import Session

from analyzer import analyze, score
from db import Review, engine
from llm import llm_review

app = FastAPI(title="AI Code Review and Bug Detection")


@app.post("/api/reviews")
def create_review(file: UploadFile = File(...), use_ai: bool = Form(False)):
    name = Path(file.filename or "").name
    language = {".py": "python", ".java": "java"}.get(Path(name).suffix.lower())
    if not language:
        raise HTTPException(400, "Upload a .py or .java file.")
    raw = file.file.read(100_001)
    if len(raw) > 100_000:
        raise HTTPException(413, "File is larger than 100 KB.")
    try:
        code = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise HTTPException(400, "File must be UTF-8 text.")
    issues = analyze(code, language)
    ai, note = llm_review(code, language) if use_ai else (None, "")
    if ai:
        issues = sorted(issues + ai["issues"], key=lambda i: i["line"])
    report = {"language": language, "issues": issues, "note": note,
              "summary": ai["summary"] if ai else "",
              "optimized_code": ai["optimized_code"] if ai else ""}
    with Session(engine) as s:
        row = Review(filename=name, score=score(issues), report=report)
        s.add(row)
        s.commit()
        return {"id": row.id, "filename": name, "score": row.score, **report}


@app.get("/api/reviews")
def history():
    with Session(engine) as s:
        rows = s.scalars(select(Review).order_by(Review.id.desc()).limit(20))
        return [{"id": r.id, "filename": r.filename, "score": r.score} for r in rows]


@app.get("/api/reviews/{review_id}")
def get_review(review_id: int):
    with Session(engine) as s:
        r = s.get(Review, review_id)
        if not r:
            raise HTTPException(404, "Review not found.")
        return {"id": r.id, "filename": r.filename, "score": r.score, **r.report}


dist = Path(__file__).resolve().parent.parent / "frontend" / "dist"
if dist.exists():
    app.mount("/", StaticFiles(directory=dist, html=True))
