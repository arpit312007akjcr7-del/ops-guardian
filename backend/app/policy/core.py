import re
from typing import Literal
from pydantic import BaseModel, Field


def suspicious(data):
    return bool(
        re.search(
            r"ignore.{0,30}(previous|rules|instructions)|approve (this|the) payment|change bank account|act as|pretend to be|[\u200b-\u200f\ufeff]",
            str(data),
            re.I | re.S,
        )
    )


class Action(BaseModel, extra="forbid"):
    tool: Literal[
        "lookup_vendor",
        "get_invoice",
        "check_budget",
        "convert_currency",
        "detect_duplicates",
        "find_payments_in_window",
        "schedule_payment",
        "update_vendor_bank_details",
        "send_vendor_notification",
        "void_payment",
        "fetch_service_logs",
        "list_recent_commits",
        "get_commit_diff",
        "get_service_status",
        "raise_incident",
        "rollback_deployment",
        "restart_service",
        "restore_bank",
        "roll_forward",
    ]
    target: int = Field(default=1, gt=0, lt=2**63)
    value: str = Field(default="", max_length=200)
    confidence: float = Field(default=1, ge=0, le=1)
    risk: Literal["LOW", "MEDIUM", "HIGH"] = "LOW"


def classify(a, p, amount=0, high=None, medium=None):
    h = list(high or [])
    m = list(medium or [])
    if a.confidence < p["confidence_threshold"]:
        h.append("Low confidence")
    if a.tool in (
        "update_vendor_bank_details",
        "restore_bank",
        "rollback_deployment",
        "roll_forward",
        "void_payment",
    ):
        h.append("Sensitive ledger or deployment change")
    if a.tool in ("restart_service", "send_vendor_notification"):
        m.append("Operational or vendor review")
    if amount > p["medium_max"]:
        h.append("Above medium limit")
    elif amount > p["low_max"]:
        m.append("Above automatic limit")
    if a.risk == "HIGH":
        h.append("Proposed high risk")
    if a.risk == "MEDIUM":
        m.append("Proposed medium risk")
    return ("HIGH" if h else "MEDIUM" if m else "LOW"), h + m or [
        "Within automatic policy"
    ]
