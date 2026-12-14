# AI-Powered Code Review and Bug Detection System

A Flask web app that finds bugs and security issues in Python and JavaScript.

- Rule-based checks: Python AST analysis plus pattern rules (works offline)
- Optional AI review with the Claude API
- Quality score and click-to-jump results

## Run

    python -m venv .venv
    source .venv/bin/activate        # Windows: .venv\Scripts\activate
    pip install -r requirements.txt
    python app.py                    # open http://127.0.0.1:5000

## AI review (optional)

    export ANTHROPIC_API_KEY=your-key    # PowerShell: $env:ANTHROPIC_API_KEY="your-key"

API usage is billed, and your code is sent to Anthropic when the box is ticked.
Set `AI_MODEL` to use a different model.

## Test

    python -m pytest

## API

`POST /api/review` with `{"code": "...", "language": "python", "use_ai": false}`

## Limits

JavaScript rules are line-based, so they can miss issues or flag text inside comments.
This is meant for local use; add authentication and rate limiting before hosting it.
