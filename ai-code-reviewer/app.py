from flask import Flask, jsonify, render_template, request

from ai_review import ai_review
from analyzer import analyze

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 200_000
WEIGHTS = {"high": 20, "medium": 10, "low": 3}


@app.get("/")
def index():
    return render_template("index.html")


@app.post("/api/review")
def review():
    data = request.get_json(silent=True)
    code = data.get("code") if isinstance(data, dict) else None
    if not isinstance(code, str) or not code.strip():
        return jsonify(error="Paste some code to review."), 400
    language = data.get("language", "python")
    if language not in ("python", "javascript"):
        return jsonify(error="Choose Python or JavaScript."), 400
    issues = analyze(code, language)
    extra, note = ai_review(code, language) if data.get("use_ai") else ([], "")
    issues = sorted(issues + extra, key=lambda i: i["line"])
    score = max(0, 100 - sum(WEIGHTS.get(i["severity"], 3) for i in issues))
    return jsonify(issues=issues, score=score, note=note)


if __name__ == "__main__":
    app.run(port=5000)
