from course_generator import clean_markdown_text, validate_course_titles


def test_clean_markdown_preserves_zwj_zwnj_and_code_blocks():
    # Telugu/Hindi ZWJ (\u200D) and ZWNJ (\u200C) should be kept; \u200B & emojis stripped; code block untouched
    raw = (
        "Hello \u200BWorld 🚀\n\n\n\n"
        "Indian script: క\u200Dష and ن\u200Cي\n"
        "<div>raw html</div>\n"
        "```python\n"
        "# Keep emoji 😀 and\n\n\nblank lines inside code\n"
        "print('ok')\n"
        "```\n"
    )
    cleaned = clean_markdown_text(raw)
    assert "\u200B" not in cleaned
    assert "🚀" not in cleaned
    assert "<div>" not in cleaned
    assert "\u200D" in cleaned
    assert "\u200C" in cleaned
    assert "# Keep emoji 😀 and\n\n\nblank lines inside code" in cleaned


def test_validate_course_titles():
    errors = validate_course_titles("# \n## Valid Lesson\nBody")
    assert any(e["line"] == 1 for e in errors)
    assert validate_course_titles("# Module 1\n## Lesson 1\nBody") == []
