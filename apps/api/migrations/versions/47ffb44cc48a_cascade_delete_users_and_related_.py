"""cascade delete users and related entities

Revision ID: 47ffb44cc48a
Revises: f6887edcd88f
Create Date: 2026-01-24 22:32:45.171762

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '47ffb44cc48a'
down_revision: Union[str, Sequence[str], None] = 'f6887edcd88f'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade():
    # ---------- events.creator_id ----------
    op.drop_constraint("events_creator_id_fkey", "events", type_="foreignkey")
    op.create_foreign_key(
        "events_creator_id_fkey",
        "events",
        "users",
        ["creator_id"],
        ["id"],
        ondelete="CASCADE",
    )

    # ---------- responded_events ----------
    op.drop_constraint("responded_events_user_id_fkey", "responded_events", type_="foreignkey")
    op.drop_constraint("responded_events_event_id_fkey", "responded_events", type_="foreignkey")

    op.create_foreign_key(
        "responded_events_user_id_fkey",
        "responded_events",
        "users",
        ["user_id"],
        ["id"],
        ondelete="CASCADE",
    )
    op.create_foreign_key(
        "responded_events_event_id_fkey",
        "responded_events",
        "events",
        ["event_id"],
        ["id"],
        ondelete="CASCADE",
    )

    # ---------- favorite_events ----------
    op.drop_constraint("favorite_events_user_id_fkey", "favorite_events", type_="foreignkey")
    op.drop_constraint("favorite_events_event_id_fkey", "favorite_events", type_="foreignkey")

    op.create_foreign_key(
        "favorite_events_user_id_fkey",
        "favorite_events",
        "users",
        ["user_id"],
        ["id"],
        ondelete="CASCADE",
    )
    op.create_foreign_key(
        "favorite_events_event_id_fkey",
        "favorite_events",
        "events",
        ["event_id"],
        ["id"],
        ondelete="CASCADE",
    )

    # ---------- event_join_requests ----------
    for col in ["requester_id", "creator_id"]:
        op.drop_constraint(
            f"event_join_requests_{col}_fkey",
            "event_join_requests",
            type_="foreignkey",
        )
        op.create_foreign_key(
            f"event_join_requests_{col}_fkey",
            "event_join_requests",
            "users",
            [col],
            ["id"],
            ondelete="CASCADE",
        )

    op.drop_constraint(
        "event_join_requests_event_id_fkey",
        "event_join_requests",
        type_="foreignkey",
    )
    op.create_foreign_key(
        "event_join_requests_event_id_fkey",
        "event_join_requests",
        "events",
        ["event_id"],
        ["id"],
        ondelete="CASCADE",
    )

    # ---------- notifications ----------
    for col in ["user_id", "requester_id"]:
        op.drop_constraint(
            f"notifications_{col}_fkey",
            "notifications",
            type_="foreignkey",
        )
        op.create_foreign_key(
            f"notifications_{col}_fkey",
            "notifications",
            "users",
            [col],
            ["id"],
            ondelete="CASCADE",
        )

    op.drop_constraint("notifications_event_id_fkey", "notifications", type_="foreignkey")
    op.create_foreign_key(
        "notifications_event_id_fkey",
        "notifications",
        "events",
        ["event_id"],
        ["id"],
        ondelete="CASCADE",
    )

def downgrade():
    # events.creator_id
    op.drop_constraint("events_creator_id_fkey", "events", type_="foreignkey")
    op.create_foreign_key(
        "events_creator_id_fkey",
        "events",
        "users",
        ["creator_id"],
        ["id"],
    )

    # Остальные FK — по аналогии, без ondelete
