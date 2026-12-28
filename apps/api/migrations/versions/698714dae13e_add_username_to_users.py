"""Add username to users

Revision ID: add_username_to_users
Revises: b39533ae9207  # <-- Твой текущий head (b39533ae9207)
Create Date: 2025-12-10

"""
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = 'add_username_to_users'
down_revision = 'b39533ae9207'  # <-- Твой текущий head
branch_labels = None
depends_on = None


def upgrade():
    # Добавляем колонку (nullable=True сначала, чтобы избежать ошибок с существующими записями)
    op.add_column('users', sa.Column('username', sa.String(length=50), nullable=True))

    # Заполняем username для существующих записей (на основе email, напр. первые 20 символов + ID для уникальности)
    op.execute("""
        UPDATE users 
        SET username = CONCAT(LEFT(email, 15), '_', id) 
        WHERE username IS NULL
    """)

    # Делаем not nullable
    op.alter_column('users', 'username', nullable=False)

    # Добавляем уникальный индекс
    op.create_unique_constraint('uq_users_username', 'users', ['username'])


def downgrade():
    # Откат: Удаляем constraint и колонку
    op.drop_constraint('uq_users_username', 'users', type_='unique')
    op.drop_column('users', 'username')


if __name__ == '__main__':
    from alembic.config import Config
    from alembic.script import load_modules
    pass