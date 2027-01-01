"""Persistent, user-scoped in-app notifications."""
import time

from sqlalchemy import func, select, update


class NotificationRepository:
    def __init__(self, session_maker=None):
        self._session_maker = session_maker

    @property
    def session_maker(self):
        if self._session_maker is None:
            from database.session import async_session_maker
            self._session_maker = async_session_maker
        return self._session_maker

    async def list_for_user(self, user_id: str, *, limit: int = 50) -> dict:
        from database.models import UserNotificationDB

        async with self.session_maker() as session:
            rows = (
                await session.execute(
                    select(
                        UserNotificationDB.id,
                        UserNotificationDB.kind,
                        UserNotificationDB.title,
                        UserNotificationDB.body,
                        UserNotificationDB.related_id,
                        UserNotificationDB.created_at,
                        UserNotificationDB.read_at,
                    )
                    .where(UserNotificationDB.user_id == user_id)
                    .order_by(UserNotificationDB.created_at.desc())
                    .limit(limit)
                )
            ).all()
            unread_count = await session.scalar(
                select(func.count())
                .select_from(UserNotificationDB)
                .where(
                    UserNotificationDB.user_id == user_id,
                    UserNotificationDB.read_at.is_(None),
                )
            )
        return {
            "notifications": [
                {
                    "id": row.id,
                    "kind": row.kind,
                    "title": row.title,
                    "body": row.body,
                    "related_id": row.related_id,
                    "created_at": row.created_at,
                    "read_at": row.read_at,
                }
                for row in rows
            ],
            "unread_count": int(unread_count or 0),
        }

    async def mark_read(self, user_id: str, notification_id: str) -> bool:
        from database.models import UserNotificationDB

        async with self.session_maker() as session:
            result = await session.execute(
                update(UserNotificationDB)
                .where(
                    UserNotificationDB.id == notification_id,
                    UserNotificationDB.user_id == user_id,
                    UserNotificationDB.read_at.is_(None),
                )
                .values(read_at=time.time())
            )
            if result.rowcount == 0:
                exists = await session.scalar(
                    select(UserNotificationDB.id).where(
                        UserNotificationDB.id == notification_id,
                        UserNotificationDB.user_id == user_id,
                    )
                )
                if exists is None:
                    return False
            await session.commit()
        return True

    async def mark_all_read(self, user_id: str) -> int:
        from database.models import UserNotificationDB

        async with self.session_maker() as session:
            result = await session.execute(
                update(UserNotificationDB)
                .where(
                    UserNotificationDB.user_id == user_id,
                    UserNotificationDB.read_at.is_(None),
                )
                .values(read_at=time.time())
            )
            await session.commit()
            return int(result.rowcount or 0)


notification_repo = NotificationRepository()
