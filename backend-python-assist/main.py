import logging
import os
import time
from collections import defaultdict, deque
from typing import Deque, Dict, List, Literal, Optional

import httpx
import jedi
import jwt
from fastapi import Depends, FastAPI, Header, HTTPException, Request, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, field_validator

# Security: never import or execute student modules inside Jedi
jedi.settings.auto_import_modules = []
jedi.settings.fast_parser = True

logging.basicConfig(
    level=os.getenv("LOG_LEVEL", "INFO").upper(),
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)
logger = logging.getLogger("kaizenq.code_assist")

# Environment configuration
JWT_SECRET = os.getenv("LMS_JWT_SECRET") or os.getenv("SUPABASE_JWT_SECRET") or ""
JWT_ALGORITHM = os.getenv("LMS_JWT_ALGORITHM", "HS256")
JWT_AUDIENCE = os.getenv("LMS_JWT_AUDIENCE", "")
ALLOWED_ORIGINS = [
    o.strip()
    for o in os.getenv("ALLOWED_ORIGINS", "https://www.kaizenq.in").split(",")
    if o.strip()
]

AI_ENABLED = os.getenv("AI_ENABLED", "true").lower() in ("1", "true", "yes")
AI_API_KEY = os.getenv("AI_API_KEY", "")
AI_MODEL = os.getenv("AI_MODEL", "gpt-4o-mini")
AI_BASE_URL = os.getenv("AI_BASE_URL", "https://api.openai.com/v1").rstrip("/")
AI_TIMEOUT_SECONDS = float(os.getenv("AI_TIMEOUT_SECONDS", "4.0"))

COMPLETE_RATE_LIMIT = int(os.getenv("COMPLETE_RATE_LIMIT_PER_MIN", "120"))
AI_RATE_LIMIT = int(os.getenv("AI_RATE_LIMIT_PER_MIN", "20"))
MAX_CODE_BYTES = 50 * 1024
MAX_PREFIX_BYTES = 6 * 1024
MAX_SUFFIX_BYTES = 2 * 1024

app = FastAPI(
    title="KaizenQ Python Code Assist API",
    version="1.0.0",
    docs_url=None if os.getenv("ENV") == "production" else "/docs",
    redoc_url=None,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["POST", "GET", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)


class SlidingWindowLimiter:
    """In-memory per-user sliding-window rate limiter (60s window)."""

    def __init__(self, max_requests: int, window_seconds: int = 60) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._buckets: Dict[str, Deque[float]] = defaultdict(deque)

    def check(self, user_id: str) -> None:
        now = time.monotonic()
        bucket = self._buckets[user_id]
        cutoff = now - self.window_seconds
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= self.max_requests:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Rate limit exceeded. Please slow down.",
            )
        bucket.append(now)


complete_limiter = SlidingWindowLimiter(COMPLETE_RATE_LIMIT)
ai_limiter = SlidingWindowLimiter(AI_RATE_LIMIT)


def verify_lms_user(authorization: Optional[str] = Header(default=None)) -> str:
    """Verify LMS session JWT on every request; anonymous access is rejected."""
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
    if not JWT_SECRET:
        logger.error("jwt_config_missing")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Authentication service is not configured.",
        )
    try:
        decode_kwargs: Dict[str, object] = {"algorithms": [JWT_ALGORITHM]}
        if JWT_AUDIENCE:
            decode_kwargs["audience"] = JWT_AUDIENCE
        else:
            decode_kwargs["options"] = {"verify_aud": False}
        payload = jwt.decode(token, JWT_SECRET, **decode_kwargs)
        user_id = str(payload.get("sub") or payload.get("user_id") or "")
        if not user_id:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Token missing subject claim.",
            )
        return user_id
    except jwt.PyJWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session token.",
        )


class CompleteRequest(BaseModel):
    code: str = Field(..., description="Python source code (<= 50 KB)")
    line: int = Field(..., ge=1, description="1-based cursor line")
    column: int = Field(..., ge=0, description="0-based cursor column")

    @field_validator("code")
    @classmethod
    def validate_code_size(cls, v: str) -> str:
        if len(v.encode("utf-8")) > MAX_CODE_BYTES:
            raise ValueError("Code payload exceeds 50 KB limit.")
        return v


class CompletionItem(BaseModel):
    name: str
    type: str
    detail: str


class CompleteResponse(BaseModel):
    items: List[CompletionItem]


class AiCompleteRequest(BaseModel):
    prefix: str = Field(..., description="Code before cursor (<= 6 KB)")
    suffix: str = Field(default="", description="Code after cursor (<= 2 KB)")

    @field_validator("prefix")
    @classmethod
    def validate_prefix_size(cls, v: str) -> str:
        if len(v.encode("utf-8")) > MAX_PREFIX_BYTES:
            raise ValueError("Prefix payload exceeds 6 KB limit.")
        return v

    @field_validator("suffix")
    @classmethod
    def validate_suffix_size(cls, v: str) -> str:
        if len(v.encode("utf-8")) > MAX_SUFFIX_BYTES:
            raise ValueError("Suffix payload exceeds 2 KB limit.")
        return v


class AiCompleteResponse(BaseModel):
    text: str


@app.get("/health")
def health() -> Dict[str, str]:
    return {"status": "ok"}


@app.post("/complete", response_model=CompleteResponse)
def complete_code(
    req: CompleteRequest,
    user_id: str = Depends(verify_lms_user),
) -> CompleteResponse:
    started = time.perf_counter()
    complete_limiter.check(user_id)

    try:
        lines = req.code.splitlines()
        safe_line = min(req.line, max(1, len(lines)))
        line_text = lines[safe_line - 1] if lines else ""
        safe_col = min(req.column, len(line_text))

        script = jedi.Script(code=req.code)
        completions = script.complete(line=safe_line, column=safe_col)

        items: List[CompletionItem] = []
        seen = set()
        for comp in completions:
            name = comp.name
            if not name or name.startswith("__") or name in seen:
                continue
            seen.add(name)
            comp_type = comp.type or "statement"
            detail = comp.description or comp_type
            items.append(
                CompletionItem(
                    name=name,
                    type=comp_type,
                    detail=detail[:80],
                )
            )
            if len(items) >= 40:
                break

        latency_ms = round((time.perf_counter() - started) * 1000, 2)
        logger.info("complete ok user=%s count=%d latency_ms=%.2f", user_id, len(items), latency_ms)
        return CompleteResponse(items=items)
    except Exception as exc:
        latency_ms = round((time.perf_counter() - started) * 1000, 2)
        logger.warning("complete error user=%s err=%s latency_ms=%.2f", user_id, type(exc).__name__, latency_ms)
        return CompleteResponse(items=[])


@app.post("/ai-complete", response_model=AiCompleteResponse)
async def ai_complete(
    req: AiCompleteRequest,
    user_id: str = Depends(verify_lms_user),
) -> AiCompleteResponse:
    started = time.perf_counter()
    ai_limiter.check(user_id)

    if not AI_ENABLED or not AI_API_KEY:
        return AiCompleteResponse(text="")

    system_prompt = (
        "You are an inline Python code autocomplete engine for beginners on KaizenQ LMS. "
        "Complete ONLY the current line or add at most ONE short next line based on prefix and suffix. "
        "NEVER write full functions, multi-line solutions, explanations, or markdown backticks. "
        "Return only raw code continuation text."
    )
    user_prompt = f"<PREFIX>\n{req.prefix}\n</PREFIX>\n<SUFFIX>\n{req.suffix}\n</SUFFIX>\nContinuation:"

    try:
        async with httpx.AsyncClient(timeout=AI_TIMEOUT_SECONDS) as client:
            resp = await client.post(
                f"{AI_BASE_URL}/chat/completions",
                headers={
                    "Authorization": f"Bearer {AI_API_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": AI_MODEL,
                    "temperature": 0,
                    "max_tokens": 60,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                },
            )
            resp.raise_for_status()
            data = resp.json()
            text = (
                data.get("choices", [{}])[0]
                .get("message", {})
                .get("content", "")
            )
            # Keep at most 2 lines and strip accidental markdown fences
            cleaned_lines = [
                ln for ln in text.replace("```python", "").replace("```", "").splitlines()
            ]
            suggestion = "\n".join(cleaned_lines[:2]).rstrip()
            latency_ms = round((time.perf_counter() - started) * 1000, 2)
            logger.info("ai_complete ok user=%s chars=%d latency_ms=%.2f", user_id, len(suggestion), latency_ms)
            return AiCompleteResponse(text=suggestion)
    except Exception as exc:
        latency_ms = round((time.perf_counter() - started) * 1000, 2)
        logger.warning("ai_complete error user=%s err=%s latency_ms=%.2f", user_id, type(exc).__name__, latency_ms)
        return AiCompleteResponse(text="")
