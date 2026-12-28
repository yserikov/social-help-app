from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List
from .. import crud, schemas, database

router = APIRouter()


@router.post("/", response_model=schemas.InterestResponse)
def create_interest(
    interest: schemas.InterestCreate,
    db: Session = Depends(database.get_db),
):
    return crud.create_interest(db, interest)

@router.get("/", response_model=List[schemas.InterestResponse])
def get_interests(
    db: Session = Depends(database.get_db),
):
    return crud.get_interests(db)
