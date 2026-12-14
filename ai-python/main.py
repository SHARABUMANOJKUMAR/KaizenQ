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
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

load_dotenv()

COURSES_DIR = Path(os.getenv("COURSES_DIR", "../data/courses")).resolve()
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()

app = FastAPI(title="KaizenQ AI/ML Service", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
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
                model="gemini-2.5-flash",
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
