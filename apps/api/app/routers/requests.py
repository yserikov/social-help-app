from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.routers.auth import get_current_user
from app import crud, schemas
from app.models import User

router = APIRouter(prefix="", tags=["Requests"])


@router.post("/events/{event_id}/join-requests", response_model=schemas.JoinRequestOut)
def create_request(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    req = crud.create_join_request(db, event_id=event_id, requester_id=current_user.id)

    # усиливаем интересы по событию (пользователь явно хочет участвовать)
    crud.boost_user_interests_from_event(db, current_user.id, event_id, action="join_request")

    return req


@router.delete("/events/{event_id}/join-requests", response_model=schemas.JoinRequestOut)
def withdraw_my_join_request(
    event_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return crud.withdraw_my_pending_join_request(
        db, event_id=event_id, requester_id=current_user.id
    )


@router.delete("/join-requests/{request_id}/withdraw", response_model=schemas.JoinRequestOut)
def withdraw_join_request_by_id(
    request_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return crud.withdraw_join_request_by_id(db, request_id=request_id, requester_id=current_user.id)


@router.post("/join-requests/{request_id}/accept", response_model=schemas.JoinRequestOut)
def accept_request(
    request_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # ✅ Вся логика (статус, чат, чат-мемберы, уведомление, commit) делается в CRUD
    req, chat_id = crud.accept_join_request(db, request_id=request_id, current_user_id=current_user.id)

    # ✅ бустим интересы после успешного accept
    crud.boost_user_interests_from_event(db, req.requester_id, req.event_id, action="join")

    # ✅ Возвращаем формат под response_model
    return {
        "id": req.id,
        "event_id": req.event_id,
        "requester_id": req.requester_id,
        "creator_id": req.creator_id,
        "status": req.status,
        "created_at": req.created_at,
        "chat_id": chat_id,
    }


@router.post("/join-requests/{request_id}/decline", response_model=schemas.JoinRequestOut)
def decline_request(
    request_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return crud.decline_join_request(db, request_id=request_id, current_user_id=current_user.id)


@router.get("/notifications", response_model=list[schemas.NotificationOut])
def my_notifications(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return crud.get_my_notifications(db, user_id=current_user.id)


@router.get("/join-requests", response_model=list[schemas.JoinRequestListItem])
def my_join_requests(
    direction: str = Query("incoming", pattern="^(incoming|outgoing)$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return crud.get_join_requests_for_user(db, user_id=current_user.id, direction=direction)
