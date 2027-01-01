"""Authenticated in-app notification endpoints."""
from fastapi import APIRouter, Depends, HTTPException

from routes.auth import require_user
from services.notification_service import notification_repo

router = APIRouter(prefix="/api/notifications", tags=["notifications"])


@router.get("")
async def list_notifications(user: dict = Depends(require_user)):
    return await notification_repo.list_for_user(user["id"])


@router.patch("/{notification_id}/read")
async def mark_notification_read(notification_id: str, user: dict = Depends(require_user)):
    if not await notification_repo.mark_read(user["id"], notification_id):
        raise HTTPException(status_code=404, detail="Notification not found.")
    return {"status": "ok"}


@router.post("/read-all")
async def mark_all_notifications_read(user: dict = Depends(require_user)):
    updated = await notification_repo.mark_all_read(user["id"])
    return {"status": "ok", "updated": updated}
