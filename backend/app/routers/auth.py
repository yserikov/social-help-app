from jose import JWTError, jwt
from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import OAuth2PasswordBearer

from sqlalchemy.orm import Session
from app import crud, database, schemas
from passlib.context import CryptContext
from datetime import datetime, timedelta, timezone
from dotenv import load_dotenv
import os

# Загрузка переменных окружения
load_dotenv()

# Конфигурация
SECRET_KEY = os.getenv("SECRET_KEY", "fallback_dev_key_only_for_testing")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30
REFRESH_TOKEN_EXPIRE_DAYS = 7

print("AUTH MODULE SECRET_KEY:", SECRET_KEY)

# Контекст для хэширования паролей.
# bcrypt в этом окружении конфликтует с passlib, поэтому используем pbkdf2_sha256.
pwd_context = CryptContext(schemes=["pbkdf2_sha256"], deprecated="auto")

# OAuth2 схема для токенов (только Bearer)
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token", auto_error=False)

router = APIRouter()

credentials_exception = HTTPException(
    status_code=401,
    detail="Could not validate credentials",
    headers={"WWW-Authenticate": "Bearer"},
)

# Функция для создания JWT-токена с expiration
def create_access_token(data: dict, expires_delta: timedelta | None = None) -> str:
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=15)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

    print("[TOKEN] CREATE | sub:", data.get("sub"), "| type:", data.get("type"))
    print("[TOKEN] HEAD:", encoded_jwt[:20])

    return encoded_jwt

# Получение текущего пользователя (с проверкой токена)
def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(database.get_db),
):
    print("\n[USER] get_current_user CALLED")
    print("[USER] TOKEN IS:", token[:30] if token else None)

    if not token:
        print("[ERR] NO TOKEN IN REQUEST (Authorization header missing or not Bearer)")
        raise HTTPException(
            status_code=401,
            detail="Missing token",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        print("[USER] DECODED PAYLOAD:", payload)

        user_id: int = int(payload.get("sub"))
        if user_id is None:
            raise credentials_exception

    except JWTError as e:
        print("[ERR] JWT DECODE ERROR:", str(e))
        raise credentials_exception

    user = crud.get_user_by_id(db, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")

    print("[OK] USER AUTH OK, user_id =", user.id)
    return user


# Эндпоинт для входа (login)
@router.post("/token")
def login(form_data: schemas.LoginForm, db: Session = Depends(database.get_db)):
    print("\n[LOGIN] ATTEMPT:", form_data.email)

    user = crud.get_user_by_email_or_username(db, form_data.email)
    if not user:
        raise HTTPException(status_code=400, detail="Incorrect email or password")

    safe_password = form_data.password.encode("utf-8")[:72].decode("utf-8")
    if not pwd_context.verify(safe_password, user.hashed_password):
        raise HTTPException(status_code=400, detail="Incorrect email or password")

    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        {"sub": str(user.id), "role": getattr(user, "role", "user")},
        access_token_expires,
    )

    refresh_token_expires = timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS)
    refresh_token = create_access_token(
        {"sub": str(user.id), "type": "refresh"},
        refresh_token_expires,
    )

    print("[LOGIN] SUCCESS user_id =", user.id)

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
    }


# Эндпоинт refresh
@router.post("/refresh")
def refresh_token(
    refresh_data: schemas.RefreshForm,
    db: Session = Depends(database.get_db),
):
    print("\n[REFRESH] CALLED")
    print("[REFRESH] TOKEN HEAD:", refresh_data.refresh_token[:20])
    print("[REFRESH] SECRET_KEY USED:", SECRET_KEY)

    credentials_exception = HTTPException(
        status_code=401,
        detail="Could not validate refresh token",
        headers={"WWW-Authenticate": "Bearer"},
    )

    try:
        payload = jwt.decode(refresh_data.refresh_token, SECRET_KEY, algorithms=[ALGORITHM])
        print("[REFRESH] DECODED PAYLOAD:", payload)

        if payload.get("type") != "refresh":
            raise credentials_exception

        user_id: int = int(payload.get("sub"))
        if user_id is None:
            raise credentials_exception

    except JWTError as e:
        print("[ERR] REFRESH JWT ERROR:", str(e))
        raise credentials_exception

    user = crud.get_user_by_id(db, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail="User not found")

    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        {"sub": str(user.id), "role": getattr(user, "role", "user")},
        access_token_expires,
    )

    print("[REFRESH] NEW ACCESS TOKEN HEAD:", access_token[:20])

    return {"access_token": access_token, "token_type": "bearer"}


# Регистрация
@router.post("/register")
def register(user: schemas.UserCreate, db: Session = Depends(database.get_db)):
    print("[REGISTER]", user.email)

    db_user = crud.get_user_by_email(db, user.email)
    if db_user:
        raise HTTPException(status_code=400, detail="Email already registered")

    new_user = crud.create_user(db=db, user=user)
    return new_user
