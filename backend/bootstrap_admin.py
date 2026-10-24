import os
import sys

from backend.app.core.database import SessionLocal
from backend.app.core.security import get_password_hash
from backend.app.models.user import User, UserRole, UserStatus


def main(*, if_configured: bool = False) -> None:
    email = os.environ.get("BOOTSTRAP_ADMIN_EMAIL", "").strip().lower()
    password = os.environ.get("BOOTSTRAP_ADMIN_PASSWORD", "")
    full_name = os.environ.get("BOOTSTRAP_ADMIN_NAME", "AyuSetu Platform Administrator").strip()
    if not email or not password:
        if if_configured and not email and not password:
            print("Admin bootstrap credentials are not configured; skipping.")
            return
        raise SystemExit("Set BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD before running this command.")
    if len(password.encode("utf-8")) > 72:
        raise SystemExit("BOOTSTRAP_ADMIN_PASSWORD must be no more than 72 UTF-8 bytes.")

    db = SessionLocal()
    try:
        if db.query(User).filter(User.role == UserRole.SYSTEM_ADMIN).first():
            print("A platform administrator already exists; no account was created.")
            return
        if db.query(User).filter(User.email == email).first():
            raise SystemExit("That email already belongs to an account; no account was created.")
        db.add(User(
            email=email,
            hashed_password=get_password_hash(password),
            full_name=full_name,
            role=UserRole.SYSTEM_ADMIN,
            status=UserStatus.ACTIVE,
        ))
        db.commit()
        print("Initial platform administrator created.")
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    if sys.argv[1:] not in ([], ["--if-configured"]):
        raise SystemExit("Usage: python backend/bootstrap_admin.py [--if-configured]")
    try:
        main(if_configured="--if-configured" in sys.argv[1:])
    except Exception as exc:
        print(f"Bootstrap failed: {exc}", file=sys.stderr)
        raise
