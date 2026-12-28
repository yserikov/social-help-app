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
    member_user_ids = list({m.user_id for m in members})
    member_users = (
        db.query(models.User.id, models.User.username)
        .filter(models.User.id.in_(member_user_ids))
        .all()
        if member_user_ids
        else []
    )
    member_user_map = {uid: username for uid, username in member_users}
    members_map = {}
    for m in members:
        members_map.setdefault(m.chat_id, []).append(
            {
                "id": m.id,
                "user_id": m.user_id,
                "chat_id": m.chat_id,
                "joined_at": m.joined_at,
                "username": member_user_map.get(m.user_id),
            }
        )

    messages = (
        db.query(models.Message)
        .filter(models.Message.chat_id.in_(chat_ids))
        .order_by(models.Message.chat_id.asc(), models.Message.created_at.desc())
        .all()
    )
    last_by_chat: dict[int, models.Message] = {}
    for msg in messages:
        if msg.chat_id not in last_by_chat:
            last_by_chat[msg.chat_id] = msg

    user_ids = list({m.user_id for m in last_by_chat.values()})
    users = db.query(models.User.id, models.User.username).filter(models.User.id.in_(user_ids)).all() if user_ids else []
    user_map = {uid: username for uid, username in users}

    return [
        {
            "id": c.id,
            "event_id": c.event_id,
            "event_name": event_map.get(c.event_id, f"Событие #{c.event_id}"),
            "created_at": c.created_at,
            "members": members_map.get(c.id, []),
            "last_message_text": (last_by_chat[c.id].text if c.id in last_by_chat else None),
            "last_message_at": (last_by_chat[c.id].created_at if c.id in last_by_chat else None),
            "last_message_user_id": (last_by_chat[c.id].user_id if c.id in last_by_chat else None),
            "last_message_username": (
                user_map.get(last_by_chat[c.id].user_id) if c.id in last_by_chat else None
            ),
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

