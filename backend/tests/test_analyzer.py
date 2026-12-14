from analyzer import analyze


def categories(code, language):
    return {i["category"] for i in analyze(code, language)}


def test_python():
    assert "syntax" in categories("def f(:\n", "python")
    assert "logic" in categories("def f(a=[]):\n    pass\n", "python")


def test_java():
    assert "syntax" in categories("class A { void f() { int x = 1 } }", "java")
    assert "logic" in categories('class A { boolean f(String s) { return s == "a"; } }', "java")
    assert not categories("class A { int f() { return 1; } }", "java")


def test_duplication():
    assert "duplication" in categories("a = 1\nb = 2\nc = 3\nd = 4\n" * 2, "python")


def test_hardcoded_secret():
    code = 'password = "secret123"\napi_key = "abc"'
    cats = categories(code, "python")
    assert "security" in cats


def test_long_function_note():
    # Just ensure it doesn't crash on normal code
    code = "def f():\n    return 1\n"
    assert isinstance(analyze(code, "python"), list)
