from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from .. import crud, schemas, database
from app.routers.auth import get_current_user  # Импорт для авторизации
from app.models import User  # Тип для current_user

router = APIRouter()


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


@router.patch("/me/avatar/", response_model=schemas.UserResponse)
def update_avatar(
        payload: schemas.UpdateAvatar,  # Новая схема (см. шаг 2)
        db: Session = Depends(database.get_db),
        current_user: User = Depends(get_current_user)
):
    updated_user = crud.update_user_avatar(db, current_user.id, payload.avatar_link)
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
