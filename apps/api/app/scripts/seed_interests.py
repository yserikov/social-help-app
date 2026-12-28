from sqlalchemy.orm import Session
from app.database import SessionLocal
from app.models import Interest

INTERESTS = [
    "Экология",
    "Уборка территорий",
    "Посадка деревьев",
    "Защита животных",
    "Приюты для животных",
    "Помощь пожилым",
    "Социальное волонтёрство",
    "Работа с детьми",
    "Наставничество",
    "Образовательные проекты",
    "Медицинская помощь",
    "Донорство",
    "Помощь в чрезвычайных ситуациях",
    "Поисково-спасательные работы",
    "Организация мероприятий",
    "Культурные проекты",
    "Фестивали и концерты",
    "IT-волонтёрство",
    "Фото и видеосъёмка",
    "Дизайн и графика",
    "Физическая помощь",
    "Ремонт и восстановление",
    "Логистика",
    "Координация волонтёров",
    "Онлайн-волонтёрство",
]

def seed_interests():
    db: Session = SessionLocal()

    try:
        existing = {i.name for i in db.query(Interest).all()}

        added = 0
        for name in INTERESTS:
            if name not in existing:
                db.add(Interest(name=name))
                added += 1

        db.commit()
        print(f"✅ Добавлено интересов: {added}")
    except Exception as e:
        db.rollback()
        print("❌ Ошибка:", e)
    finally:
        db.close()

if __name__ == "__main__":
    seed_interests()
