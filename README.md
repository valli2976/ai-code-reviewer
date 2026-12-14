# AI-Powered Code Review and Bug Detection System

**Live demo:** https://ai-code-reviewer-iew5.onrender.com

![AI Code Reviewer Screenshot](docs/screenshot.png)


> Hosted on Render's free tier, so the first load after a period of inactivity can take about a minute.



Upload a Python or Java file to find syntax errors, logic issues, security risks, inefficiencies and
duplicated code. Optionally get AI-suggested fixes and optimized code, and download a quality report.

**Stack:** Python, FastAPI, React (Vite), PostgreSQL, Docker, Claude API

## Why this project

I built this to practice production-style full-stack development with a focus on **code quality and security awareness**.  
The core is a reliable static analyzer (no external API required). AI suggestions are optional.  
This shows clean architecture, testing, and practical issue detection — useful for software engineering roles that care about maintainability and security.

## Features

- Static analysis for Python (`ast`) and Java (`tree-sitter`)
- Detects syntax errors, mutable default arguments, bare `except`, `eval()`/`exec()`, division by zero,
  nested loops, `range(len())`, empty Java `catch` blocks, Java string `==` comparisons, duplicated code,
  **possible hardcoded credentials**, and long functions
- Quality score from 0 to 100
- Optional AI review with the Claude API: extra issues, a summary and suggested optimized code
- Review history stored in a database (last 20 reviews, click to reopen)
- Downloadable Markdown report

## How it works

```
Browser (React)  --upload file-->  FastAPI  -->  static analyzer (ast / tree-sitter)
                                      |      -->  Claude API (only if "AI suggestions" is ticked)
                                      |
                                      +-->  PostgreSQL (saves each review)
```

1. You pick a `.py` or `.java` file in the React page and click **Review file**.
2. The browser sends it to `POST /api/reviews`. The backend accepts only UTF-8 text up to 100 KB.
3. `analyzer.py` runs the checks:
   - Python is parsed with the built-in `ast` module. A syntax error is reported on its own line.
   - Java is parsed with `tree-sitter`. Parse errors and risky patterns are reported.
   - A duplicate detector flags repeated 4-line blocks within the file.
4. If **AI suggestions** is ticked and `ANTHROPIC_API_KEY` is set, `llm.py` sends the numbered code to Claude.
   Claude returns JSON with a summary, more issues and optimized code, which are merged into the results.
   If the key is missing or the call fails, the static results are still shown with a note.
5. The score starts at 100. Each high issue costs 20 points, each medium 10 and each low 3 (minimum 0).
6. The report is saved to the database and returned to the page. **Recent reviews** lists past reports,
   fetched with `GET /api/reviews` and `GET /api/reviews/{id}`.

In production, the Docker image builds the React app and FastAPI serves it, so frontend and backend run as
one service.

## Project structure

```
backend/
  main.py          API routes, serves the built frontend
  analyzer.py      static checks and scoring
  llm.py           optional Claude review
  db.py            SQLAlchemy model and database connection
  tests/           unit tests for the analyzer
frontend/
  src/main.jsx     React app
  vite.config.js   dev server proxy to the backend
Dockerfile         builds frontend, then runs the backend
```

## API

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/reviews` | Upload a file (`file`) and optional `use_ai`; returns the report |
| GET | `/api/reviews` | Last 20 reviews |
| GET | `/api/reviews/{id}` | One saved report |

Interactive docs are available at `/docs` when the server is running.

## Run locally (Python 3.10+ and Node 20+)

Terminal 1:

    cd backend
    python -m venv .venv
    .venv\Scripts\activate          # macOS/Linux: source .venv/bin/activate
    pip install -r requirements.txt
    uvicorn main:app --reload

Terminal 2:

    cd frontend
    npm install
    npm run dev                     # open http://localhost:5173

## Run with Docker

    docker build -t ai-code-reviewer .
    docker run -p 8000:8000 ai-code-reviewer

Open http://localhost:8000. To enable AI suggestions, add `-e ANTHROPIC_API_KEY=your-key`.

## Settings (environment variables, set in terminal 1)

- `DATABASE_URL`: e.g. `postgresql://user:password@localhost:5432/codereview`.
  If unset, a local SQLite file is used.
- `ANTHROPIC_API_KEY`: turns on AI suggestions (billed; your code is sent to Anthropic).
- `AI_MODEL`: optional, overrides the Claude model used for AI review.

PowerShell: `$env:DATABASE_URL="..."`

## Deploy (Render)

This project is deployed on Render with Docker and a Render PostgreSQL database.

1. Create a PostgreSQL database (the free plan expires after 30 days).
2. Create a Web Service from this repo with language **Docker**, in the same region as the database.
3. Add `DATABASE_URL` (the database's internal URL).
4. Optional: add `ANTHROPIC_API_KEY` to enable AI suggestions.

Pushing to `main` redeploys automatically.

## Tests

    cd backend
    pip install pytest
    python -m pytest

## Limits

- Static checks are basic. Duplication detection finds repeated lines within one file.
- Only `.py` and `.java` files up to 100 KB are supported.
- There is no login: everyone using a deployment sees the same review history, so
  don't upload private code, and don't add an API key to a public deployment.
