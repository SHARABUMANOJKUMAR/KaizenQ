"""KaizenQ LMS - Python AI/ML Microservice (FastAPI).

Provides AI tutoring, personalized course recommendations from JSON course catalogs,
and practice/quiz explanation support.
"""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from course_generator import (
    LessonAction,
    clean_markdown_text,
    daily_course_ai_limiter,
    generateLesson,
    generate_outline,
    validate_course_titles,
    verify_admin_user,
)

load_dotenv()

COURSES_DIR = Path(os.getenv("COURSES_DIR", "../data/courses")).resolve()
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
ALLOWED_ORIGINS = [
    o.strip()
    for o in os.getenv("ALLOWED_ORIGINS", "https://www.kaizenq.in,http://localhost:5173").split(",")
    if o.strip()
]

app = FastAPI(title="KaizenQ AI/ML Service", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


class TutorRequest(BaseModel):
    question: str = Field(..., min_length=2)
    course_slug: str | None = None
    lesson_title: str | None = None


class RecommendRequest(BaseModel):
    interests: list[str] = Field(default_factory=list)
    level: str = "all_levels"
    limit: int = 4


def load_course_index() -> list[dict[str, Any]]:
    index_path = COURSES_DIR / "index.json"
    if not index_path.exists():
        return []
    return json.loads(index_path.read_text(encoding="utf-8"))


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "service": "kaizenq-ai-python",
        "courses_loaded": len(load_course_index()),
        "gemini_configured": bool(GEMINI_API_KEY),
    }


@app.post("/ai/recommend")
def recommend_courses(req: RecommendRequest) -> dict[str, Any]:
    courses = load_course_index()
    tokens = {t.lower().strip() for t in req.interests if t.strip()}

    def score_course(course: dict[str, Any]) -> tuple[int, float]:
        haystack = " ".join(
            [
                str(course.get("title", "")),
                str(course.get("category", "")),
                " ".join(course.get("skills", []) or []),
                " ".join(course.get("tags", []) or []),
            ]
        ).lower()
        hits = sum(1 for tok in tokens if tok in haystack)
        level_match = 1 if req.level in ("all_levels", course.get("level")) else 0
        return (hits * 3 + level_match, float(course.get("rating", 5.0)))

    ranked = sorted(courses, key=score_course, reverse=True)[: max(1, req.limit)]
    return {"success": True, "recommendations": ranked}


@app.post("/ai/tutor")
def ai_tutor(req: TutorRequest) -> dict[str, Any]:
    if GEMINI_API_KEY:
        try:
            from google import genai

            client = genai.Client(api_key=GEMINI_API_KEY)
            context = f"Course: {req.course_slug or 'General'} | Lesson: {req.lesson_title or 'General'}"
            response = client.models.generate_content(
                model=os.getenv("GEMINI_MODEL", "gemini-3.8-flash"),
                contents=f"You are KaizenQ's concise technical tutor. {context}\n\nStudent question: {req.question}",
            )
            return {"success": True, "answer": response.text or "", "provider": "gemini"}
        except Exception as exc:
            return {
                "success": True,
                "answer": f"AI fallback response for '{req.question}'. (Gemini call notice: {exc})",
                "provider": "fallback",
            }

    return {
        "success": True,
        "answer": (
            f"Study tip for {req.lesson_title or req.course_slug or 'this topic'}: "
            f"break '{req.question}' down into a small reproducible example, verify inputs/outputs, "
            "and test each step in the KaizenQ practice lab."
        ),
        "provider": "local-heuristic",
    }


class CourseOutlineRequest(BaseModel):
    topic: str = Field(..., min_length=2, max_length=200)
    level: str = Field(default="Beginner", max_length=40)
    language: str = Field(default="Python", max_length=40)
    lesson_count: int = Field(default=5, ge=1, le=20)
    notes: str = Field(default="", max_length=1000)


class CourseLessonRequest(BaseModel):
    topic: str = Field(..., min_length=2, max_length=200)
    level: str = Field(default="Beginner", max_length=40)
    language: str = Field(default="Python", max_length=40)
    module_title: str = Field(..., min_length=1, max_length=200)
    lesson_title: str = Field(..., min_length=1, max_length=200)
    lesson_summary: str = Field(default="", max_length=500)
    notes: str = Field(default="", max_length=1000)
    action: LessonAction = "generate"
    existing_markdown: str = Field(default="", max_length=20000)


class CleanAndValidateRequest(BaseModel):
    raw_text: str = Field(..., max_length=2 * 1024 * 1024)


@app.post("/ai/course-outline")
def ai_course_outline(
    req: CourseOutlineRequest,
    admin_uid: str = Depends(verify_admin_user),
) -> dict[str, Any]:
    remaining = daily_course_ai_limiter.check(admin_uid)
    outline = generate_outline(
        topic=req.topic,
        level=req.level,
        language=req.language,
        lesson_count=req.lesson_count,
        notes=req.notes,
    )
    return {"success": True, "outline": outline, "remainingToday": remaining}


@app.post("/ai/course-lesson")
def ai_course_lesson(
    req: CourseLessonRequest,
    admin_uid: str = Depends(verify_admin_user),
) -> dict[str, Any]:
    remaining = daily_course_ai_limiter.check(admin_uid)
    markdown = generateLesson(
        topic=req.topic,
        level=req.level,
        language=req.language,
        module_title=req.module_title,
        lesson_title=req.lesson_title,
        lesson_summary=req.lesson_summary,
        notes=req.notes,
        action=req.action,
        existing_markdown=req.existing_markdown,
    )
    return {"success": True, "markdown": markdown, "remainingToday": remaining}


@app.post("/ai/course-clean")
def ai_course_clean(
    req: CleanAndValidateRequest,
    _admin_uid: str = Depends(verify_admin_user),
) -> dict[str, Any]:
    cleaned = clean_markdown_text(req.raw_text)
    errors = validate_course_titles(cleaned)
    return {"success": True, "cleanedText": cleaned, "errors": errors}
