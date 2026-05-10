from apscheduler.schedulers.background import BackgroundScheduler
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles  # ← Используй fastapi.staticfiles, не starlette (совместимость)
import os  # ← Добавили для создания папок
from contextlib import asynccontextmanager

from app import crud
from app.database import engine, SessionLocal
from app.models import Base
from app.routers import auth, users, events, interests
from app.utils.geocode import router as geocode_router
from app.routers.requests import router as requests_router
from app.routers import chats  # импортируем роутер для чатов

# Инициализация базы данных (только таблицы)
Base.metadata.create_all(bind=engine)

# Создаём папки для static (фикс 404 на images)
os.makedirs("static/images", exist_ok=True)  # Для событий
os.makedirs("static/avatars", exist_ok=True)  # Если есть аватары пользователей

scheduler = BackgroundScheduler()


def decay_job():
    db = SessionLocal()
    try:
        crud.apply_decay_to_user_interests(db)
    finally:
        db.close()


def start_scheduler():
    scheduler.add_job(decay_job, "cron", hour=3, minute=0)
    scheduler.start()


def stop_scheduler():
    scheduler.shutdown()


@asynccontextmanager
async def lifespan(_: FastAPI):
    start_scheduler()
    try:
        yield
    finally:
        stop_scheduler()


app = FastAPI(title="Social Help App API", version="1.0.0", lifespan=lifespan)

# Монтируем static ДО роутов (чтобы /static не конфликтовал)
app.mount("/static", StaticFiles(directory="static"), name="static")


@app.get("/")
def read_root():
    return {"message": "Welcome to the Social Help App API — мониторинг волонтёрских событий!"}


# Health-check эндпоинт для дебага (проверь /health в браузере/Postman)
@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "db_connected": True,  # Можно добавить engine.connect() check
        "static_mounted": os.path.exists("static"),
        "version": "1.0.0"
    }

# Настройка CORS (для React Native / Expo Go / Postman)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:8081",  # React Native Metro
        "exp://*.*.*.*:*",  # Expo Go
        "http://10.0.2.2:8081",  # Android эмулятор
        "http://localhost:3000",  # Если web-версия
        "*"  # Временно для dev; в prod — конкретные origins
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Подключение маршрутов с prefix (избегает конфликтов)
app.include_router(auth.router, prefix="/auth", tags=["auth"])
app.include_router(users.router, prefix="/users", tags=["users"])
app.include_router(events.router, prefix="/events", tags=["events"])
app.include_router(interests.router, prefix="/interests", tags=["interests"])
app.include_router(geocode_router)
app.include_router(requests_router)
app.include_router(chats.router)

if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "main:app",  # ← Укажи module:app для лучшей совместимости
        host="0.0.0.0",
        port=8000,
        reload=True,  # Авто-перезагрузка в dev
        log_level="info"
    )
