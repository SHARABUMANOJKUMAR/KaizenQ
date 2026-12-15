import os
import jwt
from fastapi.testclient import TestClient

os.environ["LMS_JWT_SECRET"] = "test-secret-key-for-kaizenq-unit-tests"

import main  # noqa: E402

main.JWT_SECRET = os.environ["LMS_JWT_SECRET"]
client = TestClient(main.app)


def _auth_header(user_id: str = "student-123") -> dict:
    token = jwt.encode({"sub": user_id}, main.JWT_SECRET, algorithm="HS256")
    return {"Authorization": f"Bearer {token}"}


def test_complete_requires_auth() -> None:
    resp = client.post("/complete", json={"code": "x = 1\nx", "line": 2, "column": 1})
    assert resp.status_code == 401


def test_complete_user_variables_and_functions() -> None:
    code = "student_score = 95\ndef compute_grade(val):\n    return val\nstu"
    resp = client.post(
        "/complete",
        headers=_auth_header(),
        json={"code": code, "line": 4, "column": 3},
    )
    assert resp.status_code == 200
    names = [item["name"] for item in resp.json()["items"]]
    assert "student_score" in names


def test_complete_methods_after_dot() -> None:
    code = 'greeting = "hello"\ngreeting.up'
    resp = client.post(
        "/complete",
        headers=_auth_header(),
        json={"code": code, "line": 2, "column": 11},
    )
    assert resp.status_code == 200
    items = resp.json()["items"]
    assert any(item["name"] == "upper" for item in items)


def test_complete_rejects_oversized_payload() -> None:
    huge_code = "a = 1\n" * 10000  # > 50 KB
    resp = client.post(
        "/complete",
        headers=_auth_header(),
        json={"code": huge_code, "line": 1, "column": 0},
    )
    assert resp.status_code == 422
