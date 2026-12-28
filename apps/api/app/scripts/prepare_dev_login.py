import json
import secrets
import sys
from pathlib import Path

from app import crud, schemas
from app.database import SessionLocal


def prepare_dev_login(credentials_path: Path) -> schemas.UserCreate:
    if credentials_path.exists():
        credentials = schemas.UserCreate.model_validate_json(credentials_path.read_text())
    else:
        suffix = secrets.token_hex(6)
        credentials = schemas.UserCreate(
            username=f"dev_{suffix}",
            email=f"dev_{suffix}@example.test",
            password=secrets.token_urlsafe(32),
        )
        with credentials_path.open("x", encoding="utf-8") as credentials_file:
            json.dump(credentials.model_dump(), credentials_file)

    with SessionLocal() as db:
        user = crud.get_user_by_email(db, credentials.email)
        if user is None:
            crud.create_user(db, credentials)
        elif not crud.pwd_context.verify(credentials.password, user.hashed_password):
            raise RuntimeError("The saved local login does not match the test user.")

    return credentials


if __name__ == "__main__":
    credentials = prepare_dev_login(Path(sys.argv[1]))
    print(credentials.email, credentials.password)
