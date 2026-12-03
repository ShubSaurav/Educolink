import hashlib
import hmac
from fastapi import Depends, Header, HTTPException, status
from .config import Settings, get_settings


def hash_student_id(student_id: str) -> str:
    return hashlib.sha256(student_id.encode("utf-8")).hexdigest()[:12]


async def verify_internal_request(
    x_internal_secret: str = Header(default=""),
    x_student_id: str = Header(default=""),
    settings: Settings = Depends(get_settings),
) -> str:
    """
    Validates that the request originated from the authenticated Node.js Express Gateway
    and carries a verified student_id derived strictly from a validated JWT.
    """
    if not x_internal_secret or not hmac.compare_digest(x_internal_secret, settings.ai_tutor_internal_secret):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid internal gateway signature.",
        )

    student_id = x_student_id.strip()
    if not student_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authenticated student identity missing.",
        )

    return student_id
