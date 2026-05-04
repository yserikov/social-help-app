from pydantic import BaseModel, ConfigDict
from datetime import datetime
from typing import Optional, List


class RefreshForm(BaseModel):
    refresh_token: str


# Схема создания пользователя
class UserCreate(BaseModel):
    email: str
    username: str
    password: str


# Схема ответа пользователя
class UserResponse(BaseModel):
    id: int
    email: str
    username: str
    avatar_link: Optional[str] = None
    points: int
    rating: float

    class Config:
        from_attributes = True


# Схема для входа пользователя
# schemas.py
class LoginForm(BaseModel):
    email: str  # Заменяем username на email
    password: str


# Базовая схема события
class EventBase(BaseModel):
    name: str
    description: str
    date_time: datetime
    img_link: Optional[str]
    is_allowed_payment: bool
    coordinates: str
    address: Optional[str]  # ← Добавьте

    max_participants: Optional[int] = None


# Схема создания события
class EventCreate(EventBase):
    interest_ids: List[int] = []


# Базовая схема интересов
class InterestBase(BaseModel):
    name: str
    description: Optional[str]
    img_link: Optional[str]


# Схема создания интересов
class InterestCreate(InterestBase):
    pass


# Схема ответа интересов
class InterestResponse(InterestBase):
    id: int

    class Config:
        from_attributes = True


class UpdateAvatar(BaseModel):
    avatar_link: str


class EventResponse(BaseModel):
    id: int
    name: str
    description: str
    date_time: datetime
    img_link: Optional[str] = None
    is_allowed_payment: bool
    coordinates: str
    address: Optional[str] = None  # ← Добавьте

    max_participants: Optional[int] = None
    creator_id: int
    created_at: Optional[datetime] = None  # Добавлено, если нужно
    interest_ids: List[int] = []

    class Config:
        orm_mode = True


class EventsList(BaseModel):
    events: List[EventResponse]
    total: int

    class Config:
        orm_mode = True


class PushTokenCreate(BaseModel):
    token: str


class JoinRequestOut(BaseModel):
    id: int
    event_id: int
    requester_id: int
    creator_id: int
    status: str
    created_at: datetime

    class Config:
        from_attributes = True


class PendingJoinEventIds(BaseModel):
    """События, на которые текущий пользователь отправил заявку (статус pending)."""

    event_ids: List[int]


class NotificationOut(BaseModel):
    id: int
    user_id: int
    type: str
    title: str
    body: Optional[str] = None
    is_read: bool

    event_id: Optional[int] = None
    request_id: Optional[int] = None
    requester_id: Optional[int] = None
    requester_username: Optional[str] = None  # ✅ ДОБАВИЛИ

    created_at: datetime

    class Config:
        from_attributes = True


class AcceptJoinRequestOut(BaseModel):
    chat_id: int


class ChatMemberResponse(BaseModel):
    id: int
    user_id: int
    chat_id: int
    joined_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ChatResponse(BaseModel):
    id: int
    event_id: int
    event_name: str
    created_at: datetime
    members: List[ChatMemberResponse]

    model_config = ConfigDict(from_attributes=True)


class MessageCreate(BaseModel):
    text: str


class MessageOut(BaseModel):
    id: int
    chat_id: int
    user_id: int
    text: str
    created_at: datetime

    class Config:
        from_attributes = True


class MessageUser(BaseModel):
    id: int
    username: str
    model_config = ConfigDict(from_attributes=True)

class MessageResponse(BaseModel):
    id: int
    chat_id: int
    user_id: int
    text: str
    created_at: datetime
    user: MessageUser

    model_config = ConfigDict(from_attributes=True)


class MessageUserOut(BaseModel):
    id: int
    username: str

    class Config:
        from_attributes = True


class UserInterestsUpdate(BaseModel):
    interests: List[int]  # список interest_id

class UserInterestsResponse(BaseModel):
    interests: List[int]