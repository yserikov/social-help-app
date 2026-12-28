"""add updated_at and last_decay_at to user_interests

Revision ID: f6887edcd88f
Revises: ed29fe5cee92
Create Date: 2026-01-04 20:49:02.223132

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'f6887edcd88f'
down_revision: Union[str, Sequence[str], None] = 'ed29fe5cee92'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1) добавляем колонки с server_default, чтобы не упасть на существующих строках
    op.add_column(
        "user_interests",
        sa.Column("updated_at", sa.DateTime(), nullable=False, server_default=sa.text("now()")),
    )
    op.add_column(
        "user_interests",
        sa.Column("last_decay_at", sa.DateTime(), nullable=False, server_default=sa.text("now()")),
    )

    # 2) (опционально, но правильно) выставляем updated_at/last_decay_at = created_at для старых строк
    op.execute("UPDATE user_interests SET updated_at = created_at WHERE updated_at IS NULL;")
    op.execute("UPDATE user_interests SET last_decay_at = created_at WHERE last_decay_at IS NULL;")

    # 3) убираем server_default, чтобы дальше управлял ORM (не обязательно, но красиво)
    op.alter_column("user_interests", "updated_at", server_default=None)
    op.alter_column("user_interests", "last_decay_at", server_default=None)


def downgrade() -> None:
    op.drop_column("user_interests", "last_decay_at")
    op.drop_column("user_interests", "updated_at")
