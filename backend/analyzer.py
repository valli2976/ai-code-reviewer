"""Static checks for Python and Java: syntax, logic, inefficiency, duplication."""
import ast
import re

import tree_sitter_java
from tree_sitter import Language, Parser

JAVA = Language(tree_sitter_java.language())
LOOPS = {"for_statement", "enhanced_for_statement", "while_statement", "do_statement"}


def issue(line, severity, category, message):
    return {"line": line, "severity": severity, "category": category, "message": message}



def check_hardcoded_secrets(code):
    """Flag obvious hardcoded credentials (security-focused check)."""
    patterns = [
        (r'(?i)(password|passwd|pwd|secret|api[_-]?key|token|auth)\s*[=:]\s*["\'][^"\']{4,}["\']',
         "high", "security", "Possible hardcoded credential."),
    ]
    found = []
    for i, line in enumerate(code.splitlines(), 1):
        stripped = line.strip()
        if stripped.startswith(("#", "//")):
            continue
        for pat, sev, cat, msg in patterns:
            if re.search(pat, line):
                found.append(issue(i, sev, cat, msg))
                break
    return found


def check_python(code):
    try:
        tree = ast.parse(code)
    except (SyntaxError, ValueError) as e:
        return [issue(getattr(e, "lineno", None) or 1, "high", "syntax", getattr(e, "msg", str(e)))]
    found = []
    for n in ast.walk(tree):
        line = getattr(n, "lineno", 1)
        if isinstance(n, ast.ExceptHandler) and n.type is None:
            found.append(issue(line, "medium", "logic", "Bare except hides errors."))
        elif isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)):
            if any(isinstance(d, (ast.List, ast.Dict, ast.Set)) for d in n.args.defaults + n.args.kw_defaults):
                found.append(issue(line, "high", "logic", "Mutable default argument is shared between calls."))
        elif isinstance(n, ast.Call) and isinstance(n.func, ast.Name):
            if n.func.id in ("eval", "exec"):
                found.append(issue(line, "high", "security", f"{n.func.id}() can run arbitrary code."))
            if n.func.id == "range" and n.args and isinstance(n.args[0], ast.Call) \
                    and getattr(n.args[0].func, "id", "") == "len":
                found.append(issue(line, "low", "efficiency", "Consider enumerate() instead of range(len())."))
        elif isinstance(n, (ast.For, ast.While)):
            if any(isinstance(c, (ast.For, ast.While)) for c in ast.walk(n) if c is not n):
                found.append(issue(line, "medium", "efficiency", "Nested loop may be slow on large input."))
        elif isinstance(n, ast.BinOp) and isinstance(n.op, (ast.Div, ast.FloorDiv, ast.Mod)):
            if isinstance(n.right, ast.Constant) and n.right.value == 0:
                found.append(issue(line, "high", "logic", "Division by zero."))
    # Additional maintainability checks
    for n in ast.walk(tree):
        if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef)):
            end = getattr(n, "end_lineno", n.lineno)
            if end and end - n.lineno > 40:
                found.append(issue(n.lineno, "medium", "maintainability",
                                   f"Function is {end - n.lineno} lines. Consider splitting."))
    return found


def check_java(code):
    root = Parser(JAVA).parse(code.encode()).root_node
    found, stack = [], [(root, 0)]
    while stack:
        n, depth = stack.pop()
        line = n.start_point[0] + 1
        if n.type == "ERROR" or n.is_missing:
            what = f"Missing '{n.type}'." if n.is_missing else "Syntax error near this line."
            found.append(issue(line, "high", "syntax", what))
            continue
        if n.type == "catch_clause":
            body = n.child_by_field_name("body")
            if body is not None and not body.named_children:
                found.append(issue(line, "medium", "logic", "Empty catch block swallows errors."))
        if n.type == "binary_expression":
            op = n.child_by_field_name("operator").type
            sides = [n.child_by_field_name("left"), n.child_by_field_name("right")]
            if op in ("==", "!=") and any(s.type == "string_literal" for s in sides):
                found.append(issue(line, "high", "logic", "Compare strings with equals(), not == or !=."))
            if op in ("/", "%") and sides[1].text == b"0":
                found.append(issue(line, "high", "logic", "Division by zero."))
        if n.type in LOOPS:
            if depth:
                found.append(issue(line, "medium", "efficiency", "Nested loop may be slow on large input."))
            depth += 1
        stack += [(c, depth) for c in n.children]
    return found


def find_duplicates(code, size=4):
    rows = [(i, t.strip()) for i, t in enumerate(code.split("\n"), 1)]
    rows = [(i, t) for i, t in rows if t not in ("", "{", "}") and not re.match(r"(#|//|import )", t)]
    seen, found, skip_until = {}, [], 0
    for k in range(len(rows) - size + 1):
        key = tuple(t for _, t in rows[k:k + size])
        first = seen.setdefault(key, k)
        if k >= skip_until and k - first >= size:
            found.append(issue(rows[k][0], "medium", "duplication",
                               f"Repeats the block starting at line {rows[first][0]}. Move it into a function."))
            skip_until = k + size
    return found


def analyze(code, language):
    checks = check_python(code) if language == "python" else check_java(code)
    checks = checks + check_hardcoded_secrets(code)
    return sorted(checks + find_duplicates(code), key=lambda i: i["line"])


def score(issues):
    weights = {"high": 20, "medium": 10, "low": 3}
    return max(0, 100 - sum(weights.get(i["severity"], 3) for i in issues))
