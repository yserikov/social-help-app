import math
from collections import defaultdict

from fastapi import HTTPException
from sqlalchemy.orm import Session, joinedload, selectinload

from app import models, schemas
from datetime import datetime, date, timedelta, timezone
from sqlalchemy import or_, and_, select
from passlib.context import CryptContext

from app.models import UserInterest, EventInterest

pwd_context = CryptContext(schemes=["pbkdf2_sha256", "bcrypt"], deprecated="auto")

ACTION_BOOST = {
    "favorite": 0.5,
    "respond": 1.0,
    "join_request": 1.5,

    "join": 2.0,
    "view": 0.1,
}

CF_EVENT_WEIGHTS = {
    "favorite": 2.0,
    "respond": 3.0,
    "join": 5.0,   # accepted join_request
}

HALF_LIFE_DAYS = 30.0
LAMBDA = math.log(2) / HALF_LIFE_DAYS
MIN_WEIGHT = 0.05


def boost_user_interests_from_event(db: Session, user_id: int, event_id: int, action: str):
    boost = ACTION_BOOST.get(action, 0.0)
    print("BOOST action=", action, "boost=", boost, "user_id=", user_id, "event_id=", event_id)

    if boost <= 0:
        return

    # интересы события
    event_interests = (
        db.query(EventInterest.interest_id, EventInterest.weight)
        .filter(EventInterest.event_id == event_id)
        .all()
    )

    print("EVENT_INTERESTS:", event_interests)

    if not event_interests:
        return

    for interest_id, event_w in event_interests:
        ui = (
            db.query(UserInterest)
            .filter(
                and_(
                    UserInterest.user_id == user_id,
                    UserInterest.interest_id == interest_id,
                )
            )
            .one_or_none()
        )

        delta = boost * float(event_w)  # учитываем вес интереса события

        if ui is None:
            ui = UserInterest(
                user_id=user_id,
                interest_id=interest_id,
                weight=1.0 + delta,  # старт 1.0 + усиление
                source="auto",
            )
            db.add(ui)
        else:
            ui.weight = float(ui.weight) + delta
            # если интерес был manual — можно оставить manual, а можно пометить auto:
            ui.source = "auto"

    db.commit()


def apply_decay_to_user_interests(db: Session) -> int:
    now = datetime.now(timezone.utc)
    rows = db.query(UserInterest).all()
    changed = 0

    for ui in rows:
        base_time = ui.last_decay_at or ui.updated_at or ui.created_at
        dt = now - base_time
        days = dt.total_seconds() / 86400.0
        if days <= 0:
            continue

        old = float(ui.weight)
        new = old * math.exp(-LAMBDA * days)

        if new < MIN_WEIGHT and ui.source == "auto":
            ui.weight = 0.0
        else:
            ui.weight = new

        ui.last_decay_at = now
        changed += 1

    if changed:
        db.commit()

    return changed


# Получить пользователя по email
def get_user_by_email(db: Session, email: str):
    return db.query(models.User).filter(models.User.email == email).first()


def get_user_by_email_or_username(db: Session, login: str):
    normalized = (login or "").strip()
    if not normalized:
        return None

    return (
        db.query(models.User)
        .filter(
            or_(
                models.User.email.ilike(normalized),
                models.User.username.ilike(normalized),
            )
        )
        .first()
    )


# Получить пользователя по id
def get_user_by_id(db: Session, user_id: int):
    return db.query(models.User).filter(models.User.id == user_id).first()


# Создать нового пользователя
def create_user(db: Session, user: schemas.UserCreate):
    # Обрезаем password до 72 байт (ограничение bcrypt)
    safe_password = user.password[:72]
    hashed_password = pwd_context.hash(safe_password)
    db_user = models.User(
        email=user.email,
        username=user.username,  # Добавлено из схемы
        hashed_password=hashed_password,
        points=0,  # Default из модели, но явно для ясности
        rating=0.0,
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user


# Создать событие с адресом
def create_event(db: Session, event: schemas.EventCreate, creator_id: int):
    db_event = models.Event(
        name=event.name,
        description=event.description,
        date_time=event.date_time,
        img_link=event.img_link,
        is_allowed_payment=event.is_allowed_payment,
        coordinates=event.coordinates,
        address=event.address,
        max_participants=event.max_participants,
        creator_id=creator_id,
    )
    db.add(db_event)
    db.commit()
    db.refresh(db_event)

    # ✅ ВОТ ЗДЕСЬ "ПРИПИСЫВАЮТСЯ" ИНТЕРЕСЫ
    if getattr(event, "interest_ids", None):
        rows = [models.EventInterest(event_id=db_event.id, interest_id=i) for i in event.interest_ids]
        db.add_all(rows)
        db.commit()

    db.refresh(db_event)
    return db_event


# Получить все события
def get_events(db: Session):
    return db.query(models.Event).all()


# Получить все интересы
def get_interests(db: Session):
    return db.query(models.Interest).all()


# Создать новый интерес
def create_interest(db: Session, interest: schemas.InterestCreate):
    db_interest = models.Interest(**interest.model_dump())
    db.add(db_interest)
    db.commit()
    db.refresh(db_interest)
    return db_interest


def update_user_avatar(db: Session, user_id: int, avatar_link: str):
    user = db.query(models.User).filter(models.User.id == user_id).first()
    if not user:
        return None
    user.avatar_link = avatar_link
    db.commit()
    db.refresh(user)
    return user


def respond_to_event(db: Session, user_id: int, event_id: int):
    exists = db.query(models.RespondedEvent).filter_by(
        user_id=user_id, event_id=event_id
    ).first()
    if not exists:
        resp = models.RespondedEvent(user_id=user_id, event_id=event_id)
        db.add(resp)
        db.commit()
        db.refresh(resp)
        return resp
    return exists


def get_responded_events(db: Session, user_id: int):
    return (
        db.query(models.Event)
        .join(models.RespondedEvent, models.Event.id == models.RespondedEvent.event_id)
        .filter(models.RespondedEvent.user_id == user_id)
        .all()
    )


def get_pending_join_request_event_ids(db: Session, user_id: int) -> list[int]:
    rows = (
        db.query(models.EventJoinRequest.event_id)
        .filter(
            models.EventJoinRequest.requester_id == user_id,
            models.EventJoinRequest.status == "pending",
        )
        .all()
    )
    return [int(r[0]) for r in rows]


def get_archived_event_ids(db: Session, user_id: int) -> list[int]:
    rows = (
        db.query(models.ArchivedEvent.event_id)
        .filter(models.ArchivedEvent.creator_id == user_id)
        .all()
    )
    return [int(r[0]) for r in rows]


def get_my_archived_events(db: Session, user_id: int, offset: int = 0, limit: int = 50):
    query = (
        db.query(models.Event)
        .join(models.ArchivedEvent, models.ArchivedEvent.event_id == models.Event.id)
        .filter(models.ArchivedEvent.creator_id == user_id)
    )
    total = query.count()
    events = (
        query.order_by(models.Event.date_time.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    for ev in events:
        ev.interest_ids = [ei.interest_id for ei in (ev.event_interests or [])]
    return events, total


def get_event_by_id(db: Session, event_id: int):
    ev = db.query(models.Event).filter(models.Event.id == event_id).first()
    if not ev:
        return None

    ids = (
        db.query(models.EventInterest.interest_id)
        .filter(models.EventInterest.event_id == event_id)
        .all()
    )
    ev.interest_ids = [x[0] for x in ids]  # ✅ подмешиваем поле в объект
    return ev


def delete_response(db: Session, user_id: int, event_id: int) -> bool:
    resp = (
        db.query(models.RespondedEvent)
        .filter_by(user_id=user_id, event_id=event_id)
        .first()
    )
    if resp:
        db.delete(resp)
        db.commit()
        return True
    return False


def add_favorite(db: Session, user_id: int, event_id: int):
    fav = db.query(models.FavoriteEvent).filter_by(
        user_id=user_id, event_id=event_id
    ).first()
    if not fav:
        fav = models.FavoriteEvent(user_id=user_id, event_id=event_id)
        db.add(fav)
        db.commit()
        db.refresh(fav)
    return fav


def remove_favorite(db: Session, user_id: int, event_id: int) -> bool:
    fav = db.query(models.FavoriteEvent).filter_by(
        user_id=user_id, event_id=event_id
    ).first()
    if fav:
        db.delete(fav)
        db.commit()
        return True
    return False


def get_user_favorites(db: Session, user_id: int):
    return (
        db.query(models.Event)
        .join(models.FavoriteEvent, models.Event.id == models.FavoriteEvent.event_id)
        .filter(models.FavoriteEvent.user_id == user_id)
        .all()
    )


def get_events_filtered(
        db: Session,
        search: str | None = None,
        date_filter: str = "all",  # 'all' | 'today' | 'tomorrow' | 'month'
        offset: int = 0,
        limit: int = 20,
        include_archived: bool = False,
        interest_ids: list[int] | None = None,
):
    query = db.query(models.Event)
    if not include_archived:
        archived_event_ids = select(models.ArchivedEvent.event_id)
        query = query.filter(~models.Event.id.in_(archived_event_ids))

    if interest_ids:
        matching_events = select(models.EventInterest.event_id).where(
            models.EventInterest.interest_id.in_(interest_ids)
        )
        query = query.filter(models.Event.id.in_(matching_events))

    # 1) Поиск по названию, описанию и адресу
    if search:
        pattern = f"%{search}%"
        query = query.filter(
            or_(
                models.Event.name.ilike(pattern),
                models.Event.description.ilike(pattern),
                models.Event.address.ilike(pattern),
            )
        )

    # 2) Фильтрация по дате (date_time теперь DateTime в модели)
    today = date.today()
    if date_filter == "today":
        start = datetime.combine(today, datetime.min.time())
        end = datetime.combine(today + timedelta(days=1), datetime.min.time())
    elif date_filter == "tomorrow":
        start = datetime.combine(today + timedelta(days=1), datetime.min.time())
        end = datetime.combine(start + timedelta(days=1), datetime.min.time())
    elif date_filter == "month":
        start = datetime(today.year, today.month, 1)
        if start.month == 12:
            end = datetime(today.year + 1, 1, 1)
        else:
            end = datetime(today.year, today.month + 1, 1)
    else:
        start = end = None

    if start and end:
        query = query.filter(
            models.Event.date_time >= start,
            models.Event.date_time < end,
        )

    # 3) Считаем общее число для пагинации
    total = query.count()

    # 4) Собственно выборка с сортировкой и лимитом
    events = (
        query
        .order_by(models.Event.date_time)
        .offset(offset)
        .limit(limit)
        .all()
    )

    for ev in events:
        ev.interest_ids = [ei.interest_id for ei in (ev.event_interests or [])]

    return events, total


def get_all_users(db: Session):
    return db.query(models.User).all()


# Удалить событие по ID
def delete_event(db: Session, event_id: int, user_id: int) -> bool:
    ev = db.query(models.Event).filter(models.Event.id == event_id).first()
    if not ev or ev.creator_id != user_id:
        return False

    # 1) Сначала удаляем все отклики на это событие
    db.query(models.RespondedEvent).filter_by(event_id=event_id).delete()
    # 2) И все добавления в избранное
    db.query(models.FavoriteEvent).filter_by(event_id=event_id).delete()

    # 3) Теперь можно удалить само событие
    db.delete(ev)
    db.commit()
    return True


def archive_event(db: Session, event_id: int, user_id: int):
    ev = db.query(models.Event).filter(models.Event.id == event_id).first()
    if not ev:
        return None, "not_found"
    if ev.creator_id != user_id:
        return None, "forbidden"

    arch = db.query(models.ArchivedEvent).filter(models.ArchivedEvent.event_id == event_id).first()
    if arch:
        return ev, "already_archived"

    db.add(models.ArchivedEvent(event_id=event_id, creator_id=user_id))
    db.commit()
    db.refresh(ev)
    return ev, "archived"


def unarchive_event(db: Session, event_id: int, user_id: int):
    ev = db.query(models.Event).filter(models.Event.id == event_id).first()
    if not ev:
        return None, "not_found"
    if ev.creator_id != user_id:
        return None, "forbidden"

    arch = (
        db.query(models.ArchivedEvent)
        .filter(
            models.ArchivedEvent.event_id == event_id,
            models.ArchivedEvent.creator_id == user_id,
        )
        .first()
    )
    if not arch:
        return ev, "not_archived"

    db.delete(arch)
    db.commit()
    db.refresh(ev)
    return ev, "unarchived"


# Обновить событие (с поддержкой address)
def update_event(db: Session, event_id: int, event_in: schemas.EventCreate):
    ev = db.query(models.Event).filter(models.Event.id == event_id).first()
    if not ev:
        return None

    if hasattr(event_in, "model_dump"):
        update_data = event_in.model_dump()
    else:
        update_data = event_in.dict()

    interest_ids = update_data.pop("interest_ids", None)

    coords = update_data.get("coordinates")
    address = update_data.get("address")
    if coords and not address:
        from app.utils.geocoding import get_address_from_coordinates
        try:
            new_address = get_address_from_coordinates(coords)
            if new_address:
                update_data["address"] = new_address
        except Exception as e:
            print(f"Ошибка пересчета адреса при обновлении: {e}")

    for field, value in update_data.items():
        setattr(ev, field, value)

    if interest_ids is not None:
        db.query(EventInterest).filter(EventInterest.event_id == event_id).delete()
        if interest_ids:
            db.add_all(
                [EventInterest(event_id=event_id, interest_id=int(i)) for i in interest_ids]
            )

    db.commit()
    return get_event_by_id(db, event_id)


def create_join_request(db: Session, event_id: int, requester_id: int):
    event = db.query(models.Event).filter(models.Event.id == event_id).first()
    requester = db.query(models.User).filter(models.User.id == requester_id).first()
    requester_name = requester.username if requester else str(requester_id)

    if not event:
        raise HTTPException(status_code=404, detail="Event not found")

    if event.creator_id == requester_id:
        raise HTTPException(status_code=400, detail="Creator cannot join own event")

    existing = (
        db.query(models.EventJoinRequest)
        .filter(
            models.EventJoinRequest.event_id == event_id,
            models.EventJoinRequest.requester_id == requester_id,
            models.EventJoinRequest.status == "pending",
        )
        .first()
    )
    if existing:
        return existing

    req = models.EventJoinRequest(
        event_id=event_id,
        requester_id=requester_id,
        creator_id=event.creator_id,
        status="pending",
    )
    db.add(req)
    db.flush()  # чтобы получить req.id

    notif = models.Notification(
        user_id=event.creator_id,
        type="join_request",
        title="Новая заявка на участие",
        body=f"Пользователь {requester_name} хочет присоединиться к событию «{event.name}»",
        event_id=event_id,
        request_id=req.id,
        requester_id=requester_id,
        is_read=False,
    )
    db.add(notif)
    db.commit()
    db.refresh(req)
    return req


def withdraw_my_pending_join_request(db: Session, event_id: int, requester_id: int):
    """Отзыв своей заявки в статусе pending (до решения организатора)."""
    req = (
        db.query(models.EventJoinRequest)
        .filter(
            models.EventJoinRequest.event_id == event_id,
            models.EventJoinRequest.requester_id == requester_id,
            models.EventJoinRequest.status == "pending",
        )
        .first()
    )
    if not req:
        raise HTTPException(status_code=404, detail="No pending join request for this event")

    req.status = "withdrawn"

    db.query(models.Notification).filter(
        models.Notification.request_id == req.id,
        models.Notification.type == "join_request",
    ).delete(synchronize_session=False)

    db.commit()
    db.refresh(req)
    return req


def withdraw_join_request_by_id(db: Session, request_id: int, requester_id: int):
    req = (
        db.query(models.EventJoinRequest)
        .filter(
            models.EventJoinRequest.id == request_id,
            models.EventJoinRequest.requester_id == requester_id,
            models.EventJoinRequest.status == "pending",
        )
        .first()
    )
    if not req:
        raise HTTPException(status_code=404, detail="Pending join request not found")

    req.status = "withdrawn"
    db.query(models.Notification).filter(
        models.Notification.request_id == req.id,
        models.Notification.type == "join_request",
    ).delete(synchronize_session=False)
    db.commit()
    db.refresh(req)
    return req


def get_join_requests_for_user(db: Session, user_id: int, direction: str):
    query = db.query(models.EventJoinRequest)
    if direction == "incoming":
        query = query.filter(models.EventJoinRequest.creator_id == user_id)
    else:
        query = query.filter(models.EventJoinRequest.requester_id == user_id)

    reqs = query.order_by(models.EventJoinRequest.created_at.desc()).all()
    if not reqs:
        return []

    event_ids = list({r.event_id for r in reqs})
    user_ids = list({r.requester_id for r in reqs} | {r.creator_id for r in reqs})

    events = db.query(models.Event.id, models.Event.name).filter(models.Event.id.in_(event_ids)).all()
    users = db.query(models.User.id, models.User.username).filter(models.User.id.in_(user_ids)).all()

    event_map = {eid: name for eid, name in events}
    user_map = {uid: username for uid, username in users}

    return [
        {
            "id": r.id,
            "event_id": r.event_id,
            "event_name": event_map.get(r.event_id, f"Событие #{r.event_id}"),
            "requester_id": r.requester_id,
            "requester_username": user_map.get(r.requester_id),
            "creator_id": r.creator_id,
            "creator_username": user_map.get(r.creator_id),
            "status": r.status,
            "created_at": r.created_at,
        }
        for r in reqs
    ]


def get_my_notifications(db: Session, user_id: int):
    notifs = (
        db.query(models.Notification)
        .filter(models.Notification.user_id == user_id)
        .order_by(models.Notification.created_at.desc())
        .all()
    )

    out = []
    for n in notifs:
        requester_username = None
        if n.requester_id:
            u = db.query(models.User).filter(models.User.id == n.requester_id).first()
            requester_username = u.username if u else None

        out.append({
            "id": n.id,
            "user_id": n.user_id,
            "type": n.type,
            "title": n.title,
            "body": n.body,
            "is_read": n.is_read,
            "event_id": n.event_id,
            "request_id": n.request_id,
            "requester_id": n.requester_id,
            "requester_username": requester_username,  # ✅
            "created_at": n.created_at,
        })

    return out


def accept_join_request(db: Session, request_id: int, current_user_id: int):
    req = (
        db.query(models.EventJoinRequest)
        .filter(models.EventJoinRequest.id == request_id)
        .first()
    )
    if not req:
        raise HTTPException(status_code=404, detail="Join request not found")

    if req.creator_id != current_user_id:
        raise HTTPException(status_code=403, detail="Not allowed")

    # если уже обработана — вернём как есть + chat_id (если есть)
    chat = db.query(models.Chat).filter(models.Chat.event_id == req.event_id).first()
    if req.status != "pending":
        return req, (chat.id if chat else None)

    # 1) принимаем заявку
    req.status = "accepted"

    # 2) создаём/находим чат события
    chat = get_or_create_event_chat(db, req.event_id)

    # 3) добавляем участников в чат
    ensure_chat_member(db, chat.id, req.creator_id)
    ensure_chat_member(db, chat.id, req.requester_id)

    # 4) уведомление заявителю
    db.add(models.Notification(
        user_id=req.requester_id,
        type="join_request_accepted",
        title="Заявка принята",
        body="Ваша заявка на участие принята ✅",
        event_id=req.event_id,
        request_id=req.id,
        requester_id=req.requester_id,
        is_read=False,
    ))

    # 5) сохраняем всё
    db.commit()
    db.refresh(req)
    db.refresh(chat)

    return req, chat.id

def decline_join_request(db: Session, request_id: int, current_user_id: int):
    req = db.query(models.EventJoinRequest).filter(models.EventJoinRequest.id == request_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Join request not found")

    if req.creator_id != current_user_id:
        raise HTTPException(status_code=403, detail="Not allowed")

    if req.status != "pending":
        return req

    req.status = "declined"

    db.add(models.Notification(
        user_id=req.requester_id,
        type="join_request_declined",
        title="Заявка отклонена",
        body="К сожалению, вашу заявку отклонили ❌",
        event_id=req.event_id,
        request_id=req.id,
        requester_id=req.requester_id,
        is_read=False,
    ))

    db.commit()
    db.refresh(req)
    return req


def get_or_create_event_chat(db: Session, event_id: int) -> models.Chat:
    chat = db.query(models.Chat).filter(models.Chat.event_id == event_id).first()
    if chat:
        return chat

    chat = models.Chat(event_id=event_id, created_at=datetime.now(timezone.utc))
    db.add(chat)
    db.flush()  # получаем chat.id без commit
    return chat

def ensure_chat_member(db: Session, chat_id: int, user_id: int) -> None:
    exists = (
        db.query(models.ChatMember)
        .filter(
            models.ChatMember.chat_id == chat_id,
            models.ChatMember.user_id == user_id,
        )
        .first()
    )
    if exists:
        return

    db.add(models.ChatMember(
        chat_id=chat_id,
        user_id=user_id,
        joined_at=datetime.now(timezone.utc),
    ))

def get_chats_for_user(db: Session, user_id: int):
    return db.query(models.Chat).join(models.ChatMember).filter(models.ChatMember.user_id == user_id).all()


# crud.py

def get_chat_messages(db: Session, chat_id: int):
    return (
        db.query(models.Message)
        .options(joinedload(models.Message.user))  # ✅
        .filter(models.Message.chat_id == chat_id)
        .order_by(models.Message.created_at.asc())
        .all()
    )


def send_message_to_chat(db: Session, chat_id: int, user_id: int, text: str):
    msg = models.Message(chat_id=chat_id, user_id=user_id, text=text)
    db.add(msg)
    db.flush()

    chat = db.query(models.Chat).filter(models.Chat.id == chat_id).first()
    if chat:
        event = db.query(models.Event).filter(models.Event.id == chat.event_id).first()
        sender = db.query(models.User).filter(models.User.id == user_id).first()
        members = (
            db.query(models.ChatMember)
            .filter(models.ChatMember.chat_id == chat_id, models.ChatMember.user_id != user_id)
            .all()
        )
        snippet = (text or "").strip()
        if len(snippet) > 80:
            snippet = snippet[:80] + "…"
        sender_name = sender.username if sender else "Пользователь"
        event_name = event.name if event else f"событии #{chat.event_id}"

        for m in members:
            db.add(models.Notification(
                user_id=m.user_id,
                type="chat_message",
                title=f"Новое сообщение в «{event_name}»",
                body=f"{sender_name}: {snippet}" if snippet else f"{sender_name} отправил сообщение",
                event_id=chat.event_id,
                request_id=None,
                requester_id=user_id,
                is_read=False,
            ))

    db.commit()
    db.refresh(msg)

    return (
        db.query(models.Message)
        .options(joinedload(models.Message.user))  # ✅
        .filter(models.Message.id == msg.id)
        .first()
    )




def get_user_interest_ids(db: Session, user_id: int) -> list[int]:
    rows = (
        db.query(models.UserInterest)
        .filter(models.UserInterest.user_id == user_id)
        .all()
    )
    return [r.interest_id for r in rows]


def set_user_interests(db: Session, user_id: int, interest_ids: list[int]) -> list[int]:
    # удаляем старые
    db.query(models.UserInterest).filter(models.UserInterest.user_id == user_id).delete()
    db.commit()

    # добавляем новые (manual)
    new_rows = [
        models.UserInterest(user_id=user_id, interest_id=i, weight=1.0, source="manual")
        for i in interest_ids
    ]
    db.add_all(new_rows)
    db.commit()

    return interest_ids


def cosine_from_maps(user_map: dict[int, float], event_map: dict[int, float]) -> float:
    # считаем только по общим interest_id (вектора разреженные)
    common = set(user_map.keys()) & set(event_map.keys())
    if not common:
        return 0.0

    dot = sum(user_map[i] * event_map[i] for i in common)
    nu = math.sqrt(sum(w * w for w in user_map.values()))
    nv = math.sqrt(sum(w * w for w in event_map.values()))
    return 0.0 if nu == 0 or nv == 0 else dot / (nu * nv)


def get_recommended_events_cosine(db: Session, user_id: int, limit: int, offset: int):
    # 0) подзатухание (по желанию: можно вызывать редко/по крону)
    # apply_decay_to_user_interests(db)

    # 1) интересы пользователя
    u_rows = (
        db.query(UserInterest.interest_id, UserInterest.weight)
        .filter(UserInterest.user_id == user_id)
        .all()
    )
    if not u_rows:
        return {"events": [], "total": 0}

    user_map = {iid: float(w) for iid, w in u_rows}

    # 2) кандидаты событий: будущие + не свои + не responded
    responded_subq = (
        db.query(models.RespondedEvent.event_id)
        .filter(models.RespondedEvent.user_id == user_id)
        .subquery()
    )

    candidates = (
        db.query(models.Event)
        .options(selectinload(models.Event.event_interests))  # важно чтобы не было N+1
        .filter(models.Event.date_time >= datetime.now(timezone.utc))
        .filter(models.Event.creator_id != user_id)
        .filter(~models.Event.id.in_(responded_subq))
        .all()
    )

    scored = []
    for ev in candidates:
        ev_map = {ei.interest_id: float(ei.weight) for ei in (ev.event_interests or [])}
        score = cosine_from_maps(user_map, ev_map)
        if score > 0:
            scored.append((ev, score))

    scored.sort(key=lambda x: x[1], reverse=True)

    total = len(scored)
    sliced = scored[offset: offset + limit]
    events = [ev for ev, _ in sliced]

    # чтобы в мобилке интересы показывались как interest_ids
    for ev in events:
        ev.interest_ids = [ei.interest_id for ei in (ev.event_interests or [])]

    return {"events": events, "total": total}


def cosine_sparse(a: dict[int, float], b: dict[int, float]) -> float:
    common = set(a.keys()) & set(b.keys())
    if not common:
        return 0.0
    dot = sum(a[i] * b[i] for i in common)
    na = math.sqrt(sum(v*v for v in a.values()))
    nb = math.sqrt(sum(v*v for v in b.values()))
    return 0.0 if na == 0 or nb == 0 else dot / (na * nb)


def build_user_event_matrix(db: Session) -> dict[int, dict[int, float]]:
    """
    user_id -> {event_id: weight}
    """
    mat: dict[int, dict[int, float]] = defaultdict(lambda: defaultdict(float))

    # favorites
    fav_rows = db.query(models.FavoriteEvent.user_id, models.FavoriteEvent.event_id).all()
    for uid, eid in fav_rows:
        mat[uid][eid] += CF_EVENT_WEIGHTS["favorite"]

    # responded
    resp_rows = db.query(models.RespondedEvent.user_id, models.RespondedEvent.event_id).all()
    for uid, eid in resp_rows:
        mat[uid][eid] += CF_EVENT_WEIGHTS["respond"]

    # accepted join requests -> считаем как join
    jr_rows = (
        db.query(models.EventJoinRequest.requester_id, models.EventJoinRequest.event_id, models.EventJoinRequest.status)
        .all()
    )
    for uid, eid, st in jr_rows:
        if st == "accepted":
            mat[uid][eid] += CF_EVENT_WEIGHTS["join"]

    return mat


def cf_user_based_scores(db: Session, user_id: int, top_sim_users: int = 30) -> dict[int, float]:
    """
    Возвращает event_id -> cf_score (чем выше, тем лучше).
    """
    mat = build_user_event_matrix(db)

    target = mat.get(user_id) or {}
    if not target:
        return {}

    # 1) похожесть пользователей
    sims: list[tuple[int, float]] = []
    for other_uid, other_vec in mat.items():
        if other_uid == user_id:
            continue
        s = cosine_sparse(target, other_vec)
        if s > 0:
            sims.append((other_uid, s))

    sims.sort(key=lambda x: x[1], reverse=True)
    sims = sims[:top_sim_users]

    # 2) скорим события от похожих пользователей
    seen = set(target.keys())
    scores: dict[int, float] = defaultdict(float)

    for other_uid, sim in sims:
        for eid, w in mat[other_uid].items():
            if eid in seen:
                continue
            scores[eid] += sim * w  # классика user-based CF

    if not scores:
        return {}

    # Те же ограничения, что у контентной части: только будущие события,
    # не свои и без уже откликнутых — иначе CF тянет прошедшие мероприятия.
    now = datetime.now(timezone.utc)
    responded_subq = (
        db.query(models.RespondedEvent.event_id)
        .filter(models.RespondedEvent.user_id == user_id)
        .subquery()
    )
    valid_rows = (
        db.query(models.Event.id)
        .filter(models.Event.id.in_(list(scores.keys())))
        .filter(models.Event.date_time >= now)
        .filter(models.Event.creator_id != user_id)
        .filter(~models.Event.id.in_(responded_subq))
        .all()
    )
    valid_ids = {int(r[0]) for r in valid_rows}
    return {eid: s for eid, s in scores.items() if eid in valid_ids}


def content_cosine_scores(db: Session, user_id: int) -> dict[int, float]:
    """
    event_id -> content_score (cosine по интересам).
    """
    u_rows = (
        db.query(UserInterest.interest_id, UserInterest.weight)
        .filter(UserInterest.user_id == user_id)
        .all()
    )
    if not u_rows:
        return {}

    user_map = {iid: float(w) for iid, w in u_rows}

    responded_subq = (
        db.query(models.RespondedEvent.event_id)
        .filter(models.RespondedEvent.user_id == user_id)
        .subquery()
    )

    candidates = (
        db.query(models.Event)
        .options(selectinload(models.Event.event_interests))
        .filter(models.Event.date_time >= datetime.now(timezone.utc))
        .filter(models.Event.creator_id != user_id)
        .filter(~models.Event.id.in_(responded_subq))
        .all()
    )

    scores: dict[int, float] = {}
    for ev in candidates:
        ev_map = {ei.interest_id: float(ei.weight) for ei in (ev.event_interests or [])}
        s = cosine_from_maps(user_map, ev_map)
        if s > 0:
            scores[ev.id] = s
    return scores


def minmax_norm(scores: dict[int, float]) -> dict[int, float]:
    if not scores:
        return {}
    vals = list(scores.values())
    mn, mx = min(vals), max(vals)
    if mx - mn < 1e-12:
        return {k: 1.0 for k in scores.keys()}  # все равны
    return {k: (v - mn) / (mx - mn) for k, v in scores.items()}


def get_recommended_events_hybrid(
    db: Session,
    user_id: int,
    limit: int,
    offset: int,
    alpha: float = 0.7,   # вес content-based
    beta: float = 0.3,    # вес CF
):
    """
    Гибрид: alpha * content_cosine + beta * collaborative(user-based cosine)
    """
    # 1) считаем обе модели
    content = content_cosine_scores(db, user_id)
    cf = cf_user_based_scores(db, user_id)

    # 2) нормализуем, чтобы шкалы были сопоставимы
    content_n = minmax_norm(content)
    cf_n = minmax_norm(cf)

    # 3) объединяем по union event_id
    all_ids = set(content_n.keys()) | set(cf_n.keys())
    if not all_ids:
        return {"events": [], "total": 0}

    final: list[tuple[int, float]] = []
    for eid in all_ids:
        s = alpha * content_n.get(eid, 0.0) + beta * cf_n.get(eid, 0.0)
        if s > 0:
            final.append((eid, s))

    final.sort(key=lambda x: x[1], reverse=True)

    total = len(final)
    slice_ids = [eid for eid, _ in final[offset: offset + limit]]

    # 4) достаём события + interests одним запросом
    events = (
        db.query(models.Event)
        .options(selectinload(models.Event.event_interests))
        .filter(models.Event.id.in_(slice_ids))
        .all()
    )
    # сохранить порядок по score
    by_id = {e.id: e for e in events}
    ordered = [by_id[i] for i in slice_ids if i in by_id]

    for ev in ordered:
        ev.interest_ids = [ei.interest_id for ei in (ev.event_interests or [])]

    return {"events": ordered, "total": total}
