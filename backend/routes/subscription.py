"""Subscription and payment routes for Sastra AI.

A simple plan model: users start on the free plan with an inactive
subscription. Paying activates a plan for 30 days and unlocks features such
as the Documents workspace.
"""
import time
import logging
from typing import Optional

from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel, Field

from routes.auth import require_user
from services.auth_service import user_repo

logger = logging.getLogger("cambo.routes.subscription")
router = APIRouter(prefix="/api/subscription", tags=["subscription"])


PLANS = [
    {
        "id": "free",
        "name": "Free",
        "price": 0,
        "currency": "USD",
        "interval": "month",
        "features": ["Chat", "Learning", "News"],
    },
    {
        "id": "pro",
        "name": "Pro",
        "price": 9,
        "currency": "USD",
        "interval": "month",
        "features": ["Everything in Free", "Documents workspace", "Priority support"],
    },
    {
        "id": "team",
        "name": "Team",
        "price": 29,
        "currency": "USD",
        "interval": "month",
        "features": ["Everything in Pro", "Shared folders", "Admin controls"],
    },
]

PLAN_IDS = {p["id"] for p in PLANS}


class SubscribeRequest(BaseModel):
    plan_id: str = Field(..., min_length=2, max_length=32)


@router.get("/plans")
async def list_plans():
    return {"plans": PLANS}


@router.get("/status")
async def subscription_status(user: dict = Depends(require_user)):
    return {
        "plan": user.get("plan", "free"),
        "status": user.get("subscription_status", "inactive"),
        "expires_at": user.get("subscription_expires_at"),
    }


@router.post("/subscribe")
async def subscribe(payload: SubscribeRequest, user: dict = Depends(require_user)):
    # Payments are not wired to a real provider yet, so we do not grant
    # access through this endpoint.
    raise HTTPException(status_code=501, detail="Payment processing is not available yet.")
    if payload.plan_id not in PLAN_IDS:
        raise HTTPException(status_code=400, detail="Unknown plan.")
    if payload.plan_id == "free":
        updated = await user_repo.update_user(
            user["id"],
            {"plan": "free", "subscription_status": "inactive", "subscription_expires_at": None},
        )
        return {
            "plan": updated.get("plan", "free") if updated else "free",
            "status": updated.get("subscription_status", "inactive") if updated else "inactive",
            "expires_at": None,
        }

    expires_at = time.time() + 30 * 24 * 3600
    updated = await user_repo.update_user(
        user["id"],
        {"plan": payload.plan_id, "subscription_status": "active", "subscription_expires_at": expires_at},
    )
    if not updated:
        raise HTTPException(status_code=404, detail="User account not found.")
    return {
        "plan": updated.get("plan", payload.plan_id),
        "status": updated.get("subscription_status", "active"),
        "expires_at": updated.get("subscription_expires_at", expires_at),
    }


@router.post("/cancel")
async def cancel(user: dict = Depends(require_user)):
    updated = await user_repo.update_user(
        user["id"],
        {"subscription_status": "cancelled", "subscription_expires_at": None},
    )
    if not updated:
        raise HTTPException(status_code=404, detail="User account not found.")
    return {
        "plan": updated.get("plan", user.get("plan", "free")),
        "status": updated.get("subscription_status", "cancelled"),
        "expires_at": None,
    }
