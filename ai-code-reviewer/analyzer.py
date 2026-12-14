"""Rule-based bug detection. Python uses the AST; all languages get text rules."""
import ast
import re

TEXT_RULES = [
    (None, r"(?i)(password|passwd|secret|api_?key|token)\s*[:=]\s*['\"][^'\"]{4,}['\"]", "high", "Hardcoded secret. Load it from an environment variable."),
    (None, r"\b(TODO|FIXME)\b", "low", "Unfinished work marker."),
    ("javascript", r"\beval\s*\(", "high", "eval() can run arbitrary code."),
    ("javascript", r"(?<![=!])==(?!=)", "medium", "Loose equality. Use ===."),
    ("javascript", r"\bvar\s+", "low", "Use let or const instead of var."),
    ("javascript", r"\.innerHTML\s*=", "high", "Possible XSS. Use textContent."),
]


def issue(line, severity, message):
    return {"line": line, "severity": severity, "message": message, "source": "rules"}


def check_python(code):
    try:
        tree = ast.parse(code)
    except (SyntaxError, ValueError) as e:
        return [issue(getattr(e, "lineno", None) or 1, "high", f"Syntax error: {getattr(e, 'msg', e)}")]

    found, imports = [], {}
    used = {n.id for n in ast.walk(tree) if isinstance(n, ast.Name)}
    for node in ast.walk(tree):
        line = getattr(node, "lineno", 1)
        if isinstance(node, ast.ExceptHandler) and node.type is None:
            found.append(issue(line, "medium", "Bare except hides real errors. Catch a specific exception."))
        elif isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            defaults = node.args.defaults + node.args.kw_defaults
            if any(isinstance(d, (ast.List, ast.Dict, ast.Set)) for d in defaults):
                found.append(issue(line, "high", "Mutable default argument is shared between calls. Use None."))
            if node.end_lineno - line > 50:
                found.append(issue(line, "low", f"Function '{node.name}' is over 50 lines. Consider splitting it."))
        elif isinstance(node, ast.Call):
            if isinstance(node.func, ast.Name) and node.func.id in ("eval", "exec"):
                found.append(issue(line, "high", f"{node.func.id}() can run arbitrary code."))
            if any(k.arg == "shell" and isinstance(k.value, ast.Constant) and k.value.value is True for k in node.keywords):
                found.append(issue(line, "high", "shell=True allows command injection."))
        elif isinstance(node, ast.Compare):
            for op, right in zip(node.ops, node.comparators):
                if isinstance(op, (ast.Eq, ast.NotEq)) and isinstance(right, ast.Constant) and right.value is None:
                    found.append(issue(line, "low", "Use 'is None' or 'is not None'."))
        elif isinstance(node, ast.BinOp) and isinstance(node.op, (ast.Div, ast.FloorDiv)):
            if isinstance(node.right, ast.Constant) and node.right.value == 0:
                found.append(issue(line, "high", "Division by zero."))
        elif isinstance(node, (ast.Import, ast.ImportFrom)):
            if getattr(node, "module", None) != "__future__":
                for a in node.names:
                    if a.name != "*":
                        imports[(a.asname or a.name).split(".")[0]] = line
    found += [issue(l, "low", f"'{n}' is imported but never used.") for n, l in imports.items() if n not in used]
    return found


def analyze(code, language="python"):
    found = check_python(code) if language == "python" else []
    for number, text in enumerate(code.split("\n"), 1):
        for lang, pattern, severity, message in TEXT_RULES:
            if lang in (None, language) and re.search(pattern, text):
                found.append(issue(number, severity, message))
    return sorted(found, key=lambda i: i["line"])
