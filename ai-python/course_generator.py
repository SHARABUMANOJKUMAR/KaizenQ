"""Server-side AI Course Generator & Text Sanitizer for KaizenQ LMS.

- Calls Gemini API (behind generateLesson / generate_outline) using server env vars.
- Cleans output text: strips control/zero-width chars (preserving ZWJ/ZWNJ for Indian
  languages), strips emojis & raw HTML, collapses extra blank lines, and never
  modifies fenced code blocks.
- Enforces admin-only access and daily per-admin rate limits.
"""

from __future__ import annotations

import json
import os
import re
import time
from collections import defaultdict, deque
from typing import Any, Deque, Dict, List, Literal, Optional

import httpx
from fastapi import Header, HTTPException, status

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.8-flash").strip()
ADMIN_EMAILS = {
    e.strip().lower()
    for e in os.getenv("ADMIN_EMAILS", "").split(",")
    if e.strip()
}
LMS_JWT_SECRET = os.getenv("LMS_JWT_SECRET", "").strip()
COURSE_AI_DAILY_LIMIT = int(os.getenv("COURSE_AI_DAILY_LIMIT", "50"))

LessonAction = Literal["generate", "regenerate", "simplify", "add_example", "add_quiz"]

# Keep ZWJ (\u200D) and ZWNJ (\u200C) for Indian scripts; strip other zero-width & control chars
_CONTROL_AND_ZW_RE = re.compile(
    r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u200B\u200E\u200F\u202A-\u202E\u2060-\u206F\uFEFF]"
)
_EMOJI_RE = re.compile(
    "["
    "\U0001F300-\U0001F5FF"
    "\U0001F600-\U0001F64F"
    "\U0001F680-\U0001F6FF"
    "\U0001F700-\U0001F77F"
    "\U0001F780-\U0001F7FF"
    "\U0001F800-\U0001F8FF"
    "\U0001F900-\U0001F9FF"
    "\U0001FA00-\U0001FA6F"
    "\U0001FA70-\U0001FAFF"
    "\u2600-\u26FF"
    "\u2700-\u27BF"
    "\uFE0F"
    "]+",
    flags=re.UNICODE,
)
_HTML_TAG_RE = re.compile(r"</?[a-zA-Z][a-zA-Z0-9-]*(?:\s+[^>]*)?>")
_FENCE_SPLIT_RE = re.compile(r"(```[\s\S]*?```)", flags=re.MULTILINE)


class DailyRateLimiter:
    """In-memory per-admin sliding 24-hour rate limiter."""

    def __init__(self, max_requests: int, window_seconds: int = 86400) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._buckets: Dict[str, Deque[float]] = defaultdict(deque)

    def check(self, admin_id: str) -> int:
        now = time.time()
        bucket = self._buckets[admin_id]
        cutoff = now - self.window_seconds
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= self.max_requests:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Daily AI generation limit ({self.max_requests}/day) reached. Try again tomorrow.",
            )
        bucket.append(now)
        return self.max_requests - len(bucket)


daily_course_ai_limiter = DailyRateLimiter(COURSE_AI_DAILY_LIMIT)


def _clean_prose_segment(segment: str) -> str:
    text = segment.replace("\r\n", "\n").replace("\r", "\n")
    text = _CONTROL_AND_ZW_RE.sub("", text)
    text = _EMOJI_RE.sub("", text)
    text = _HTML_TAG_RE.sub("", text)
    # Collapse 3+ blank lines to max 2 newlines
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text


def clean_markdown_text(raw: str) -> str:
    """Clean Markdown prose while leaving fenced code blocks untouched."""
    if not raw:
        return ""
    parts = _FENCE_SPLIT_RE.split(raw)
    cleaned: List[str] = []
    for idx, part in enumerate(parts):
        if idx % 2 == 1:
            # Inside ```...``` fenced block: preserve verbatim
            cleaned.append(part)
        else:
            cleaned.append(_clean_prose_segment(part))
    return "".join(cleaned).strip()


def validate_course_titles(raw_text: str) -> List[Dict[str, Any]]:
    """Validate front matter title and module/lesson headings with 1-based line numbers."""
    errors: List[Dict[str, Any]] = []
    lines = (raw_text or "").replace("\r\n", "\n").split("\n")
    has_module = False
    has_lesson = False

    for idx, line in enumerate(lines, start=1):
        if line.startswith("# "):
            has_module = True
            if not line[2:].strip():
                errors.append({"line": idx, "message": "Module heading '# ' cannot be empty."})
        elif line.startswith("## "):
            has_lesson = True
            if not line[3:].strip():
                errors.append({"line": idx, "message": "Lesson heading '## ' cannot be empty."})

    if not has_module:
        errors.append({"line": 1, "message": "At least one '# Module' heading is required."})
    if not has_lesson:
        errors.append({"line": 1, "message": "At least one '## Lesson' heading is required."})
    return errors


async def verify_admin_user(authorization: Optional[str] = Header(default=None)) -> str:
    """Verify Bearer token and enforce admin role."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid Authorization header.",
        )
    token = authorization[7:].strip()
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Empty bearer token.",
        )

    # 1. Try Firebase ID token verification via Google tokeninfo
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.get(
                "https://oauth2.googleapis.com/tokeninfo",
                params={"id_token": token},
            )
        if resp.status_code == 200:
            info = resp.json()
            email = str(info.get("email", "")).lower()
            role = str(info.get("role", "")).lower()
            uid = str(info.get("sub") or info.get("user_id") or email)
            if role == "admin" or (ADMIN_EMAILS and email in ADMIN_EMAILS):
                return uid
            # If ADMIN_EMAILS is not configured, require explicit admin claim
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Admin role required for AI course generation.",
            )
    except HTTPException:
        raise
    except Exception:
        pass

    # 2. Fallback: verify HS256 LMS JWT if configured
    if LMS_JWT_SECRET:
        try:
            import jwt  # type: ignore

            payload = jwt.decode(
                token,
                LMS_JWT_SECRET,
                algorithms=["HS256"],
                options={"verify_aud": False},
            )
            role = str(payload.get("role", "")).lower()
            email = str(payload.get("email", "")).lower()
            uid = str(payload.get("sub") or payload.get("user_id") or email)
            if role == "admin" or (ADMIN_EMAILS and email in ADMIN_EMAILS):
                return uid
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Admin role required for AI course generation.",
            )
        except HTTPException:
            raise
        except Exception:
            pass

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired admin token.",
    )


def _call_ai_provider(prompt: str, json_mode: bool = False) -> str:
    """Single provider adapter (Gemini first). Swap implementation here to change AI provider."""
    api_key = os.getenv("GEMINI_API_KEY", GEMINI_API_KEY).strip()
    model = os.getenv("GEMINI_MODEL", GEMINI_MODEL).strip() or "gemini-3.8-flash"

    if not api_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="GEMINI_API_KEY is not configured on the server.",
        )

    from google import genai
    from google.genai import types

    client = genai.Client(api_key=api_key)
    config = (
        types.GenerateContentConfig(
            temperature=0.3,
            response_mime_type="application/json",
        )
        if json_mode
        else types.GenerateContentConfig(temperature=0.4)
    )
    response = client.models.generate_content(
        model=model,
        contents=prompt,
        config=config,
    )
    return response.text or ""


def generate_outline(
    topic: str,
    level: str,
    language: str,
    lesson_count: int,
    notes: str = "",
) -> Dict[str, Any]:
    """Generate a structured course outline with modules and lessons."""
    prompt = f"""Create a structured course outline for an LMS.
Topic: {topic}
Level: {level}
Programming Language: {language}
Total Lessons: {lesson_count}
Notes: {notes or 'None'}

Rules:
- Return ONLY valid JSON matching this schema:
  {{
    "title": "Course Title",
    "description": "Concise 1-2 sentence course description",
    "modules": [
      {{
        "title": "Module Title",
        "lessons": [
          {{ "title": "Lesson Title", "summary": "1 sentence focus" }}
        ]
      }}
    ]
  }}
- Total lessons across all modules MUST equal {lesson_count}.
- No emojis, no HTML, no filler text.
"""
    raw = _call_ai_provider(prompt, json_mode=True)
    data = json.loads(raw)

    modules = []
    for mod in data.get("modules", []):
        lessons = []
        for les in mod.get("lessons", []):
            lessons.append(
                {
                    "title": clean_markdown_text(str(les.get("title", "Lesson"))),
                    "summary": clean_markdown_text(str(les.get("summary", ""))),
                }
            )
        if lessons:
            modules.append(
                {
                    "title": clean_markdown_text(str(mod.get("title", "Module"))),
                    "lessons": lessons,
                }
            )

    return {
        "title": clean_markdown_text(str(data.get("title", topic))),
        "description": clean_markdown_text(str(data.get("description", ""))),
        "modules": modules,
    }


def generateLesson(
    topic: str,
    level: str,
    language: str,
    module_title: str,
    lesson_title: str,
    lesson_summary: str = "",
    notes: str = "",
    action: LessonAction = "generate",
    existing_markdown: str = "",
) -> str:
    """Single swappable lesson generator supporting generate, regenerate, simplify, add_example, add_quiz."""
    action_instructions = {
        "generate": "Write the complete lesson from scratch.",
        "regenerate": "Rewrite this lesson fresh with clearer explanations and a different code example.",
        "simplify": f"Simplify the existing lesson for {level} learners using shorter sentences and clearer steps.",
        "add_example": f"Keep the existing lesson and add one more practical, runnable {language} code example with explanation.",
        "add_quiz": "Keep the existing lesson and expand/improve the Quiz section with 3 clear multiple-choice questions and answers.",
    }[action]

    existing_block = (
        f"\nExisting lesson Markdown:\n{existing_markdown}\n"
        if existing_markdown and action in ("simplify", "add_example", "add_quiz")
        else ""
    )

    prompt = f"""You are writing a technical LMS lesson in plain Markdown.
Course Topic: {topic}
Level: {level}
Language: {language}
Module: {module_title}
Lesson: {lesson_title}
Summary: {lesson_summary or 'N/A'}
Notes: {notes or 'None'}
Task: {action_instructions}
{existing_block}
Strict Formatting Rules:
- Output ONLY plain Markdown for the lesson body (do NOT include `# ` or `## ` headings, do NOT include front matter).
- Use these exact `### ` sections in order:
  ### Objectives
  ### Explanation
  ### Code
  ### Flowchart (include a ```mermaid block ONLY if a flowchart adds clarity)
  ### Practice
  ### Quiz
  ### Summary
- All code must be inside fenced code blocks with the language name (e.g. ```{language.lower()}).
- No emojis, no raw HTML tags, no filler phrases like "Sure! Here is your lesson".
"""
    raw = _call_ai_provider(prompt, json_mode=False)
    return clean_markdown_text(raw)
