from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import PushToken
from app.routers.auth import get_current_user
from app.schemas import PushTokenCreate

router = APIRouter(prefix="/push-tokens", tags=["push-tokens"])

@router.post("/")
def save_push_token(
    payload: PushTokenCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    existing = db.query(PushToken).filter_by(user_id=current_user.id).first()
    if existing:
        existing.token = payload.token
    else:
        db.add(PushToken(user_id=current_user.id, token=payload.token))
    db.commit()
    return {"ok": True}
