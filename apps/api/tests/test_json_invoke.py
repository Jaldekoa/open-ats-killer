from app.llm.json_invoke import parse_json_content


def test_parse_plain_object():
    data = parse_json_content('{"overall": 70, "label": "Mejorable"}')
    assert data["overall"] == 70


def test_parse_fenced_and_trailing_comma():
    raw = """```json
{"overall": 70, "improvements": [{"title": "x",}],}
```"""
    data = parse_json_content(raw)
    assert data["overall"] == 70
    assert data["improvements"][0]["title"] == "x"


def test_parse_truncated_object():
    raw = '{"overall": 72, "summary": "Hola Jon, tu CV'
    data = parse_json_content(raw)
    assert data["overall"] == 72
    assert "Hola Jon" in data["summary"]


def test_parse_content_blocks():
    data = parse_json_content([{"type": "text", "text": '{"stack": 80}'}])
    assert data["stack"] == 80


def test_parse_rejects_non_json():
    try:
        parse_json_content("no hay llaves aqui")
    except ValueError as exc:
        assert "JSON" in str(exc)
    else:
        raise AssertionError("expected ValueError")
