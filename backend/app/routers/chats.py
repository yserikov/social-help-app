from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.routers.auth import get_current_user
from app import models, schemas, crud

router = APIRouter(prefix="/chats", tags=["Chats"])


def _ensure_member(db: Session, chat_id: int, user_id: int):
    member = (
        db.query(models.ChatMember)
        .filter(models.ChatMember.chat_id == chat_id, models.ChatMember.user_id == user_id)
        .first()
    )
    if not member:
        raise HTTPException(status_code=403, detail="You are not a member of this chat")


@router.get("/", response_model=List[schemas.ChatResponse])
def get_my_chats(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    chats = (
        db.query(models.Chat)
        .join(models.ChatMember, models.ChatMember.chat_id == models.Chat.id)
        .filter(models.ChatMember.user_id == current_user.id)
        .order_by(models.Chat.created_at.desc())
        .all()
    )

    if not chats:
        return []

    event_ids = list({c.event_id for c in chats})
    events = (
        db.query(models.Event.id, models.Event.name)
        .filter(models.Event.id.in_(event_ids))
        .all()
    )
    event_map = {eid: name for eid, name in events}

    chat_ids = [c.id for c in chats]
    members = (
        db.query(models.ChatMember)
        .filter(models.ChatMember.chat_id.in_(chat_ids))
        .all()
    )
    members_map = {}
    for m in members:
        members_map.setdefault(m.chat_id, []).append(m)

    return [
        {
            "id": c.id,
            "event_id": c.event_id,
            "event_name": event_map.get(c.event_id, f"Событие #{c.event_id}"),
            "created_at": c.created_at,
            "members": members_map.get(c.id, []),
        }
        for c in chats
    ]


# ✅ Сообщения: отдаём с user.username
@router.get("/{chat_id}/messages", response_model=List[schemas.MessageResponse])
def read_messages(
    chat_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    _ensure_member(db, chat_id, current_user.id)
    return crud.get_chat_messages(db, chat_id)


@router.post("/{chat_id}/messages", response_model=schemas.MessageResponse)
def create_message(
    chat_id: int,
    body: schemas.MessageCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    _ensure_member(db, chat_id, current_user.id)
    return crud.send_message_to_chat(db, chat_id, current_user.id, body.text)
