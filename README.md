# AI-Powered Code Review and Bug Detection System

**Live demo:** https://ai-code-reviewer-iew5.onrender.com

![AI Code Review screenshot](docs/screenshot.png)

Upload a Python or Java file to find syntax errors, logic issues, inefficiencies and duplicated code,
get AI-suggested optimized code, and download a quality report.

**Stack:** Python, FastAPI, React, PostgreSQL, Claude API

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

## Settings (environment variables, set in terminal 1)

- `DATABASE_URL`: e.g. `postgresql://user:password@localhost:5432/codereview`.
  If unset, a local SQLite file is used.
- `ANTHROPIC_API_KEY`: turns on AI suggestions (billed; your code is sent to Anthropic).

PowerShell: `$env:DATABASE_URL="..."`

## Deploy (Render)

1. Create a PostgreSQL database.
2. Create a Web Service from this repo with language **Docker**.
3. Add `DATABASE_URL` (the database's internal URL).

## Tests

    cd backend
    pip install pytest
    python -m pytest

## Limits

Static checks are basic. Duplication detection finds repeated lines within one file.
There is no login: everyone using a deployment sees the same review history, so
don't upload private code, and don't add an API key to a public deployment.
