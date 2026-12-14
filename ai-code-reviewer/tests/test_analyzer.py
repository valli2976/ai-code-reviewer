from analyzer import analyze


def messages(code, lang="python"):
    return " ".join(i["message"] for i in analyze(code, lang))


def test_python_bugs():
    out = messages("import os\ndef f(a=[]):\n    return eval(a)\n")
    assert "Mutable default" in out and "eval()" in out and "never used" in out


def test_javascript_bugs():
    assert "===" in messages("if (a == b) {}", "javascript")


def test_clean_code():
    assert analyze("def add(a, b):\n    return a + b\n") == []
