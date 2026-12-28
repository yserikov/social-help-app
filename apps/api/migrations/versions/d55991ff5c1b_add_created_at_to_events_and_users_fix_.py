"""Add created_at to events, fix date_time type to DateTime

Revision ID: add_created_at_to_events_fix_date_time
Revises: d2a3d60dba8a
Create Date: 2025-12-10

"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy import DateTime

# revision identifiers, used by Alembic.
revision = "abcdef123456"
down_revision = "d2a3d60dba8a"  # Зависит от последней ревизии (d2a3d60dba8a)
branch_labels = None
depends_on = None


def upgrade():
    # Добавляем created_at для events (с default для новых записей)
    op.add_column("events", sa.Column("created_at", DateTime(), server_default=sa.func.now(), nullable=True))

    # Фикс date_time: String -> DateTime (обратное изменение из ревизии 083bbee0f276)
    op.alter_column("events", "date_time",
                    existing_type=sa.String(),
                    type_=DateTime(),
                    existing_nullable=True,
                    postgresql_using="date_time::timestamp")  # CAST для PostgreSQL (предполагает ISO-формат в строках)

    # Заполняем created_at для существующих записей
    op.execute("UPDATE events SET created_at = CURRENT_TIMESTAMP WHERE created_at IS NULL")

    # Делаем created_at not nullable
    op.alter_column("events", "created_at", nullable=False)


def downgrade():
    # Откат created_at
    op.alter_column("events", "created_at", nullable=True)
    op.execute("UPDATE events SET created_at = NULL")
    op.drop_column("events", "created_at")

    # Откат date_time: DateTime -> String (как в ревизии 083bbee0f276)
    op.alter_column("events", "date_time",
                    existing_type=DateTime(),
                    type_=sa.String(),
                    existing_nullable=True,
                    postgresql_using="date_time::text")  # CAST обратно


if __name__ == "__main__":
    from alembic.config import Config
    from alembic.script import load_modules
    # Just print the code
    pass