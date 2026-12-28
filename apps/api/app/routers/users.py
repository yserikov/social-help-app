import os
import time
from typing import List
from urllib.parse import unquote
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy.orm import Session
from .. import crud, schemas, database
from app.routers.auth import get_current_user  # Импорт для авторизации
from app.models import User  # Тип для current_user

router = APIRouter()


async def _save_avatar_file(image: UploadFile) -> str:
    if not image.filename:
        raise HTTPException(status_code=400, detail="Файл аватара не выбран")

    original_filename = unquote(image.filename)
    ext = os.path.splitext(original_filename)[1].lower()
    if ext not in {".jpg", ".jpeg", ".png", ".webp", ".gif"}:
        ext = ".jpg"

    safe_filename = f"{int(time.time())}_{uuid4().hex[:8]}{ext}"
    file_path = os.path.join("static/avatars", safe_filename)
    os.makedirs("static/avatars", exist_ok=True)

    try:
        with open(file_path, "wb") as buffer:
            buffer.write(await image.read())
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ошибка сохранения аватара: {str(e)}")

    return f"/static/avatars/{safe_filename}"


@router.get("/{user_id}", response_model=schemas.UserResponse)
def read_user_by_id(
        user_id: int,
        db: Session = Depends(database.get_db),
):
    user = crud.get_user_by_id(db, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    return user


@router.get("/me/", response_model=schemas.UserResponse)
def get_user_me(
        current_user: User = Depends(get_current_user)  # Тип User, не UserResponse
):
    return current_user


@router.post("/me/avatar/", response_model=schemas.UserResponse)
async def upload_avatar(
    avatar: UploadFile = File(...),
    db: Session = Depends(database.get_db),
    current_user: User = Depends(get_current_user),
):
    avatar_link = await _save_avatar_file(avatar)
    updated_user = crud.update_user_avatar(db, current_user.id, avatar_link)
    if not updated_user:
        raise HTTPException(status_code=404, detail="User not found")
    return updated_user


@router.patch("/me/avatar/", response_model=schemas.UserResponse)
def update_avatar(
        payload: schemas.UpdateAvatar,
        db: Session = Depends(database.get_db),
        current_user: User = Depends(get_current_user)
):
    link = (payload.avatar_link or "").strip()
    if not link.startswith("/static/avatars/") and not link.startswith("http"):
        raise HTTPException(
            status_code=400,
            detail="Используйте POST /users/me/avatar/ для загрузки файла",
        )
    updated_user = crud.update_user_avatar(db, current_user.id, link)
    if not updated_user:
        raise HTTPException(status_code=404, detail="User not found")
    return updated_user


@router.get("/me/responded/", response_model=List[schemas.EventResponse])
def read_responded_events(
        db: Session = Depends(database.get_db),
        current_user: User = Depends(get_current_user)
):
    return crud.get_responded_events(db, current_user.id)


@router.get("/me/join-requests/pending", response_model=schemas.PendingJoinEventIds)
def read_pending_join_event_ids(
    db: Session = Depends(database.get_db),
    current_user: User = Depends(get_current_user),
):
    ids = crud.get_pending_join_request_event_ids(db, current_user.id)
    return {"event_ids": ids}


@router.get("/me/favorites/", response_model=List[schemas.EventResponse])
def read_favorites(
        db: Session = Depends(database.get_db),
        current_user: User = Depends(get_current_user)
):
    return crud.get_user_favorites(db, current_user.id)


@router.get("/", response_model=List[schemas.UserResponse])  # GET /users/ для всех (админ)
def read_all_users(
        db: Session = Depends(database.get_db),
):
    return crud.get_all_users(db)


@router.get("/me/interests/", response_model=schemas.UserInterestsResponse)
def get_my_interests(
    db: Session = Depends(database.get_db),
    current_user: User = Depends(get_current_user),
):
    ids = crud.get_user_interest_ids(db, current_user.id)
    return {"interests": ids}

@router.put("/me/interests/", response_model=schemas.UserInterestsResponse)
def update_my_interests(
    payload: schemas.UserInterestsUpdate,
    db: Session = Depends(database.get_db),
    current_user: User = Depends(get_current_user),
):
    if len(payload.interests) == 0:
        raise HTTPException(status_code=400, detail="Choose at least one interest")
    if len(payload.interests) > 15:
        raise HTTPException(status_code=400, detail="Too many interests (max 15)")

    ids = crud.set_user_interests(db, current_user.id, payload.interests)
    return {"interests": ids}
