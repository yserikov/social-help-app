from datetime import datetime, timezone

from sqlalchemy import (
    Column,
    Integer,
    String,
    Boolean,
    DateTime,
    ForeignKey,
    Float,
    func,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from app.database import Base

def utc_now():
    return datetime.now(timezone.utc)


# -------------------------
# Связь пользователь — интерес
# -------------------------
class UserInterest(Base):
    __tablename__ = "user_interests"
    __table_args__ = (UniqueConstraint("user_id", "interest_id", name="uq_user_interest"),)

    id = Column(Integer, primary_key=True, index=True)

    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    interest_id = Column(Integer, ForeignKey("interests.id", ondelete="CASCADE"), nullable=False, index=True)

    weight = Column(Float, default=1.0, nullable=False)
    source = Column(String, default="manual", nullable=False)  # manual/auto
    created_at = Column(DateTime, default=utc_now, nullable=False)

    updated_at = Column(DateTime, default=utc_now, nullable=False)
    last_decay_at = Column(DateTime, default=utc_now, nullable=False)

    user = relationship("User", back_populates="user_interests", passive_deletes=True)
    interest = relationship("Interest", back_populates="user_interests", passive_deletes=True)


# -------------------------
# Пользователь
# -------------------------
class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)

    email = Column(String, unique=True, index=True, nullable=False)
    username = Column(String, unique=True, index=True, nullable=False)

    hashed_password = Column(String, nullable=False)
    avatar_link = Column(String, nullable=True)

    points = Column(Integer, default=0)
    rating = Column(Float, default=0.0)

    # При удалении пользователя:
    # - удаляем его интересы, избранное, отклики, сообщения/участия в чатах, заявки, уведомления
    user_interests = relationship(
        "UserInterest",
        back_populates="user",
        cascade="all, delete-orphan",
        passive_deletes=True,
        lazy="selectin",
    )

    favorites = relationship(
        "FavoriteEvent",
        back_populates="user",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )

    responded_events = relationship(
        "RespondedEvent",
        back_populates="user",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )

    # ⚠️ ВАЖНО: события, созданные пользователем, тоже удаляются (см. ondelete="CASCADE" в Event.creator_id)
    created_events = relationship(
        "Event",
        foreign_keys="Event.creator_id",
        back_populates="creator",
        passive_deletes=True,
    )

    # Чатовая часть (участники / сообщения)
    chat_memberships = relationship(
        "ChatMember",
        back_populates="user",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )

    messages = relationship(
        "Message",
        back_populates="user",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )

    # Заявки на участие (как отправитель и как организатор)
    join_requests_sent = relationship(
        "EventJoinRequest",
        foreign_keys="EventJoinRequest.requester_id",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    join_requests_received = relationship(
        "EventJoinRequest",
        foreign_keys="EventJoinRequest.creator_id",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )

    # Уведомления (кому)
    notifications = relationship(
        "Notification",
        foreign_keys="Notification.user_id",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


# -------------------------
# Связь событие — интерес
# -------------------------
class EventInterest(Base):
    __tablename__ = "event_interests"
    __table_args__ = (UniqueConstraint("event_id", "interest_id", name="uq_event_interest"),)

    id = Column(Integer, primary_key=True, index=True)

    event_id = Column(Integer, ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True)
    interest_id = Column(Integer, ForeignKey("interests.id", ondelete="CASCADE"), nullable=False, index=True)

    weight = Column(Float, default=1.0, nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    event = relationship("Event", back_populates="event_interests", passive_deletes=True)
    interest = relationship("Interest", back_populates="event_interests", passive_deletes=True)


# -------------------------
# Событие
# -------------------------
class Event(Base):
    __tablename__ = "events"

    id = Column(Integer, primary_key=True, index=True)

    name = Column(String, index=True)
    description = Column(String)
    date_time = Column(DateTime)

    created_at = Column(DateTime, default=utc_now)

    img_link = Column(String, nullable=True)
    is_allowed_payment = Column(Boolean, default=False)

    coordinates = Column(String)
    address = Column(String, nullable=True)

    max_participants = Column(Integer, nullable=True)

    # 🔥 КАСКАД: при удалении пользователя удаляются его события
    creator_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)

    creator = relationship("User", foreign_keys=[creator_id], back_populates="created_events", passive_deletes=True)

    event_interests = relationship(
        "EventInterest",
        back_populates="event",
        cascade="all, delete-orphan",
        passive_deletes=True,
        lazy="selectin",
    )

    # Всё, что связано с событием — тоже улетает каскадом
    favorites = relationship(
        "FavoriteEvent",
        back_populates="event",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )

    responded = relationship(
        "RespondedEvent",
        back_populates="event",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )

    join_requests = relationship(
        "EventJoinRequest",
        back_populates="event",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )

    notifications = relationship(
        "Notification",
        back_populates="event",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )

    # 1:1 чат (удалится при удалении события)
    chat = relationship(
        "Chat",
        back_populates="event",
        cascade="all, delete-orphan",
        passive_deletes=True,
        uselist=False,
    )

    archives = relationship(
        "ArchivedEvent",
        back_populates="event",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


# -------------------------
# Отклик / участие (простая таблица)
# -------------------------
class RespondedEvent(Base):
    __tablename__ = "responded_events"

    id = Column(Integer, primary_key=True, index=True)

    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    event_id = Column(Integer, ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True)

    user = relationship("User", back_populates="responded_events", passive_deletes=True)
    event = relationship("Event", back_populates="responded", passive_deletes=True)


# -------------------------
# Интерес
# -------------------------
class Interest(Base):
    __tablename__ = "interests"

    id = Column(Integer, primary_key=True, index=True)

    name = Column(String, nullable=False)
    description = Column(String, nullable=True)
    img_link = Column(String, nullable=True)

    user_interests = relationship(
        "UserInterest",
        back_populates="interest",
        cascade="all, delete-orphan",
        passive_deletes=True,
        lazy="selectin",
    )

    event_interests = relationship(
        "EventInterest",
        back_populates="interest",
        cascade="all, delete-orphan",
        passive_deletes=True,
        lazy="selectin",
    )


# -------------------------
# Избранное
# -------------------------
class FavoriteEvent(Base):
    __tablename__ = "favorite_events"

    id = Column(Integer, primary_key=True, index=True)

    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    event_id = Column(Integer, ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True)

    user = relationship("User", back_populates="favorites", passive_deletes=True)
    event = relationship("Event", back_populates="favorites", passive_deletes=True)


class ArchivedEvent(Base):
    __tablename__ = "archived_events"
    __table_args__ = (UniqueConstraint("event_id", name="uq_archived_event"),)

    id = Column(Integer, primary_key=True, index=True)
    event_id = Column(Integer, ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True)
    creator_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    event = relationship("Event", back_populates="archives", passive_deletes=True)


# -------------------------
# Заявки на участие
# -------------------------
class EventJoinRequest(Base):
    __tablename__ = "event_join_requests"

    id = Column(Integer, primary_key=True, index=True)

    event_id = Column(Integer, ForeignKey("events.id", ondelete="CASCADE"), nullable=False, index=True)

    requester_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    creator_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)

    status = Column(String, default="pending", nullable=False)  # pending/accepted/rejected/canceled
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    event = relationship("Event", back_populates="join_requests", passive_deletes=True)

    requester = relationship(
        "User",
        foreign_keys=[requester_id],
        passive_deletes=True,
        overlaps="join_requests_sent",
    )
    creator = relationship(
        "User",
        foreign_keys=[creator_id],
        passive_deletes=True,
        overlaps="join_requests_received",
    )

    notifications = relationship(
        "Notification",
        back_populates="request",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


# -------------------------
# Уведомления
# -------------------------
class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)

    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)  # кому

    type = Column(String, nullable=False)  # join_request / etc.
    title = Column(String, nullable=False)
    body = Column(String, nullable=True)
    is_read = Column(Boolean, default=False, nullable=False)

    event_id = Column(Integer, ForeignKey("events.id", ondelete="CASCADE"), nullable=True, index=True)
    request_id = Column(Integer, ForeignKey("event_join_requests.id", ondelete="CASCADE"), nullable=True, index=True)

    requester_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    user = relationship("User", foreign_keys=[user_id], passive_deletes=True, overlaps="notifications")
    event = relationship("Event", back_populates="notifications", passive_deletes=True)
    request = relationship("EventJoinRequest", back_populates="notifications", passive_deletes=True)

    requester = relationship("User", foreign_keys=[requester_id], passive_deletes=True)


# -------------------------
# Чат (1 чат на событие)
# -------------------------
class Chat(Base):
    __tablename__ = "chats"

    id = Column(Integer, primary_key=True, index=True)

    event_id = Column(Integer, ForeignKey("events.id", ondelete="CASCADE"), nullable=False, unique=True, index=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    event = relationship("Event", back_populates="chat", passive_deletes=True)

    members = relationship(
        "ChatMember",
        back_populates="chat",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )

    messages = relationship(
        "Message",
        back_populates="chat",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


# -------------------------
# Участники чата
# -------------------------
class ChatMember(Base):
    __tablename__ = "chat_members"
    __table_args__ = (UniqueConstraint("chat_id", "user_id", name="uq_chat_member"),)

    id = Column(Integer, primary_key=True, index=True)

    chat_id = Column(Integer, ForeignKey("chats.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)

    joined_at = Column(DateTime, default=utc_now, nullable=False)

    chat = relationship("Chat", back_populates="members", passive_deletes=True)
    user = relationship("User", back_populates="chat_memberships", passive_deletes=True)


# -------------------------
# Сообщения чата
# -------------------------
class Message(Base):
    __tablename__ = "messages"

    id = Column(Integer, primary_key=True, index=True)

    chat_id = Column(Integer, ForeignKey("chats.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)

    text = Column(Text, nullable=False)
    created_at = Column(DateTime, default=utc_now, nullable=False)

    chat = relationship("Chat", back_populates="messages", passive_deletes=True)
    user = relationship("User", back_populates="messages", passive_deletes=True)

