import os
import time
import json
from uuid import uuid4
from urllib.parse import unquote
from datetime import datetime
from typing import Optional

import requests
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Query, Response
from sqlalchemy.orm import Session
from starlette import status

from app.utils.geocoding import get_address_from_coordinates
from app.models import EventInterest, User
from app.routers.auth import get_current_user
from .. import crud, schemas, database

router = APIRouter()

ONESIGNAL_APP_ID = os.getenv("ONESIGNAL_APP_ID")
ONESIGNAL_REST_KEY = os.getenv("ONESIGNAL_REST_KEY")

get_db = database.get_db


async def save_uploaded_event_image(image: UploadFile) -> str:
    original_filename = unquote(image.filename or "image.jpg")
    timestamp = int(time.time())
    ext = os.path.splitext(original_filename)[1] or ".png"
    safe_suffix = uuid4().hex[:8]
    safe_filename = f"{timestamp}_{safe_suffix}{ext}"
    file_path = os.path.join("static/images", safe_filename)

    os.makedirs("static/images", exist_ok=True)

    with open(file_path, "wb") as buffer:
        buffer.write(await image.read())

    return f"/static/images/{safe_filename}"


@router.get("/recommended", response_model=schemas.EventsList, tags=["events"])
def get_recommended_events(
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    # можешь регулировать баланс прямо из клиента/для тестов
    alpha: float = Query(0.7, ge=0.0, le=1.0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """
    Гибрид: content-based + collaborative.
    Если у тебя пока нет CF данных, всё равно будет работать за счёт content части.
    """
    beta = 1.0 - alpha
    return crud.get_recommended_events_hybrid(db, current_user.id, limit, offset, alpha=alpha, beta=beta)


@router.get("/{event_id}/", response_model=schemas.EventResponse, tags=["events"])
def get_event(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ev = crud.get_event_by_id(db, event_id)
    if not ev:
        raise HTTPException(status_code=404, detail="Event not found")

    # фиксируем просмотр (это влияет на user_interests через boost)
    if ev.creator_id != current_user.id:
        crud.boost_user_interests_from_event(db, current_user.id, event_id, action="view")

    return ev


@router.get("/archived/me-ids", response_model=schemas.PendingJoinEventIds, tags=["events"])
def get_my_archived_event_ids(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ids = crud.get_archived_event_ids(db, current_user.id)
    return {"event_ids": ids}


@router.post("/", response_model=schemas.EventResponse, tags=["events"])
async def create_event(
    name: str = Form(...),
    description: str = Form(...),
    date_time: datetime = Form(...),
    coordinates: str = Form(...),
    is_allowed_payment: bool = Form(...),
    max_participants: Optional[int] = Form(None),
    interest_ids: str = Form("[]"),
    image: UploadFile = File(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    img_link: Optional[str] = None

    if image and image.filename:
        try:
            img_link = await save_uploaded_event_image(image)
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Ошибка сохранения изображения: {str(e)}")

    address = None
    if coordinates:
        try:
            address = get_address_from_coordinates(coordinates)
        except Exception:
            address = coordinates  # fallback

    event_in = schemas.EventCreate(
        name=name,
        description=description,
        date_time=date_time,
        img_link=img_link,
        is_allowed_payment=is_allowed_payment,
        coordinates=coordinates,
        address=address,
        max_participants=max_participants,
    )

    # 1) создаём событие
    event = crud.create_event(db, event_in, current_user.id)

    # 2) парсим интересы
    try:
        ids = json.loads(interest_ids)
        if not isinstance(ids, list):
            raise ValueError
    except Exception:
        raise HTTPException(status_code=422, detail="Invalid interest_ids")

    # 3) связи event ↔ interest
    for iid in ids:
        db.add(EventInterest(event_id=event.id, interest_id=int(iid), weight=1.0))

    db.commit()
    db.refresh(event)
    return event


@router.get("/", response_model=schemas.EventsList, tags=["events"])
def get_events(
    search: str | None = Query(None, title="Поисковая строка", examples=["музыка"]),
    date_filter: str = Query("all", pattern="^(all|today|tomorrow|month)$"),
    offset: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=100),
    include_archived: bool = Query(False),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    events, total = crud.get_events_filtered(
        db,
        search,
        date_filter,
        offset,
        limit,
        include_archived=include_archived,
    )
    return {"events": events, "total": total}


def send_push_notification(title: str, body: str):
    if not ONESIGNAL_APP_ID or not ONESIGNAL_REST_KEY:
        return
    url = "https://onesignal.com/api/v1/notifications"
    headers = {
        "Content-Type": "application/json; charset=utf-8",
        "Authorization": f"Basic {ONESIGNAL_REST_KEY}",
    }
    payload = {
        "app_id": ONESIGNAL_APP_ID,
        "included_segments": ["Subscribed Users"],
        "headings": {"en": title},
        "contents": {"en": body},
    }
    requests.post(url, headers=headers, json=payload)


@router.post("/{event_id}/respond/", response_model=schemas.EventResponse, tags=["events"])
def respond_to_event(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    event = crud.get_event_by_id(db, event_id)
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    crud.respond_to_event(db, current_user.id, event_id)
    crud.boost_user_interests_from_event(db, current_user.id, event_id, action="respond")
    send_push_notification("Новый отклик!", f"Вы откликнулись на событие '{event.name}'")
    return event


@router.delete("/{event_id}/respond/", status_code=status.HTTP_204_NO_CONTENT, tags=["events"])
def delete_response(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    removed = crud.delete_response(db, current_user.id, event_id)
    if not removed:
        raise HTTPException(status_code=404, detail="Response not found")


@router.post("/{event_id}/favorite/", response_model=schemas.EventResponse, tags=["events"])
def add_favorite(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ev = crud.get_event_by_id(db, event_id)
    if not ev:
        raise HTTPException(status_code=404, detail="Event not found")

    crud.add_favorite(db, current_user.id, event_id)
    crud.boost_user_interests_from_event(db, current_user.id, event_id, action="favorite")
    return ev


@router.delete("/{event_id}/favorite/", status_code=status.HTTP_204_NO_CONTENT, tags=["events"])
def delete_favorite(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    removed = crud.remove_favorite(db, current_user.id, event_id)
    if not removed:
        raise HTTPException(status_code=404, detail="Favorite not found")


@router.put("/{event_id}/", response_model=schemas.EventResponse, tags=["events"])
def update_event(
    event_id: int,
    payload: schemas.EventCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ev = crud.get_event_by_id(db, event_id)
    if not ev:
        raise HTTPException(status_code=404, detail="Event not found")
    if ev.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to update this event")

    updated_ev = crud.update_event(db, event_id, payload)
    return updated_ev


@router.post("/{event_id}/archive", response_model=schemas.EventResponse, tags=["events"])
def archive_my_event(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ev, status_key = crud.archive_event(db, event_id, current_user.id)
    if status_key == "not_found":
        raise HTTPException(status_code=404, detail="Event not found")
    if status_key == "forbidden":
        raise HTTPException(status_code=403, detail="Not authorized to archive this event")
    return ev


@router.delete("/{event_id}/archive", response_model=schemas.EventResponse, tags=["events"])
def unarchive_my_event(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ev, status_key = crud.unarchive_event(db, event_id, current_user.id)
    if status_key == "not_found":
        raise HTTPException(status_code=404, detail="Event not found")
    if status_key == "forbidden":
        raise HTTPException(status_code=403, detail="Not authorized to unarchive this event")
    return ev


@router.patch("/{event_id}/image/", response_model=schemas.EventResponse, tags=["events"])
async def update_event_image(
    event_id: int,
    image: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ev = crud.get_event_by_id(db, event_id)
    if not ev:
        raise HTTPException(status_code=404, detail="Event not found")
    if ev.creator_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to update this event")
    if not image or not image.filename:
        raise HTTPException(status_code=400, detail="Image file is required")

    try:
        ev.img_link = await save_uploaded_event_image(image)
        db.commit()
        db.refresh(ev)
        return ev
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ошибка сохранения изображения: {str(e)}")


@router.delete("/{event_id}/", status_code=status.HTTP_204_NO_CONTENT, tags=["events"])
def delete_event(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    removed = crud.delete_event(db, event_id, current_user.id)
    if not removed:
        raise HTTPException(status_code=404, detail="Event not found")


@router.post("/{event_id}/view", status_code=status.HTTP_204_NO_CONTENT, tags=["events"])
def mark_view(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    ev = crud.get_event_by_id(db, event_id)
    if not ev:
        raise HTTPException(status_code=404, detail="Event not found")

    if ev.creator_id != current_user.id:
        crud.boost_user_interests_from_event(db, current_user.id, event_id, action="view")

    return Response(status_code=status.HTTP_204_NO_CONTENT)
