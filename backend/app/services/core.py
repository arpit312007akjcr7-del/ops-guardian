from decimal import Decimal, ROUND_HALF_UP
import hashlib, json, time
from contextlib import asynccontextmanager
from fastapi import HTTPException
from app.db import engine
from app.policy.core import Action, classify, suspicious
from app.tools.external import github, rate
from app.config import settings
from pydantic import BaseModel


def dump(x):
    return json.dumps(x, default=str, sort_keys=True, separators=(",", ":"))


def digest(x):
    return hashlib.sha256(dump(x).encode()).hexdigest()


def check(ok, msg="Forbidden"):
    if not ok:
        raise HTTPException(403, msg)


@asynccontextmanager
async def tx():
    async with engine.begin() as c:
        db = (await c.get_raw_connection()).driver_connection
        await db.set_type_codec(
            "jsonb", schema="pg_catalog", encoder=str, decoder=str, format="text"
        )
        yield db


async def audit(d, u, event, data, r=None):
    await d.execute("select pg_advisory_xact_lock(99182)")
    prev = await d.fetchval("select hash from audit_log order by id desc limit 1") or ""
    content = [str(u.id), r, event, data, prev]
    await d.execute(
        "insert into audit_log(actor_type,actor_id,run_id,event_type,payload_json,prev_hash,hash) values('user',$1,$2,$3,$4,$5,$6)",
        str(u.id),
        r,
        event,
        dump(data),
        prev,
        digest(content),
    )


async def policy(d):
    return {
        k: json.loads(v)
        for k, v in await d.fetch("select key,value from policy_settings")
    }


async def getrun(d, u, r, lock=False):
    row = await d.fetchrow(
        "select * from agent_runs where id=$1" + (" for update" if lock else ""), r
    )
    check(row and (row["user_id"] == u.id or u.role != "requester"))
    return row


class Result(BaseModel):
    status: str
    output: str


async def execute(u, r, a, author="executor", approval=None, undo=None):
    async with tx() as d:
        run = await getrun(d, u, r, True)
        p = await policy(d)
        check(run["status"] == "running" and not p["kill_switch"], "Run stopped")
        count = await d.fetchval("select count(*) from run_steps where run_id=$1", r)
        check(count < settings.max_tool_calls_per_run, "Tool limit")
        t, i = a.tool, a.target
        incident = {
            "fetch_service_logs",
            "list_recent_commits",
            "get_commit_diff",
            "get_service_status",
            "rollback_deployment",
            "restart_service",
            "roll_forward",
        }
        if not undo:
            check(t not in {"restore_bank", "roll_forward"})
            check(
                t not in incident
                if run["kind"] == "finance"
                else t in incident | {"find_payments_in_window", "void_payment"}
            )
        start = time.monotonic()
        h = []
        m = []
        amount = 0
        out = {}
        if run["injection_detected"] or suspicious(a.value):
            h.append("Untrusted instructions")
        if t in (
            "get_invoice",
            "schedule_payment",
            "detect_duplicates",
            "convert_currency",
        ):
            inv = await d.fetchrow(
                """select i.*,v.status vendor_status,v.bank_changed_at>now()-interval '7 days' changed from invoices i join vendors v on v.id=i.vendor_id where i.id=$1 for update""",
                i,
            )
            check(inv, "Unknown invoice")
            dup = await d.fetchval(
                "select exists(select from invoices where vendor_id=$1 and invoice_number=$2 and id<>$3 and created_at>=now()-$4::int*interval '1 day')",
                inv["vendor_id"],
                inv["invoice_number"],
                i,
                p["duplicate_window_days"],
            )
            out = dict(inv) if t == "get_invoice" else {"duplicate": dup}
            if t in ("schedule_payment", "convert_currency"):
                n, source = await rate(inv["currency"])
                amount = (inv["amount"] * n).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
                check(amount > 0, "Amount below one paise")
                out = {"base_amount": str(amount), "currency": "INR", "rate_source": source, "source_amount": str(inv["amount"]), "source_currency": inv["currency"]}
                if inv["currency"] != "INR":
                    m.append("Currency conversion")
                if source == "demo fallback":
                    h.append("Estimated rate")
            if t == "schedule_payment":
                check(inv["status"] in ("received", "validated"), "Already processed")
                budget = await d.fetchrow(
                    "select * from budgets where department='Engineering' order by period desc limit 1 for update"
                )
                check(budget and budget["currency"] == "INR", "INR budget required")
                projected = budget["spent_amount"] + amount
                if projected > budget["limit_amount"]:
                    h.append("Budget exceeded")
                elif projected >= Decimal("0.9") * budget["limit_amount"]:
                    m.append("Nearly exhausted")
                if dup:
                    h.append("Duplicate invoice")
                if inv["vendor_status"] != "active" or inv["changed"]:
                    h.append("Vendor flagged")
                if sum(
                    Decimal(str(x["amount"])) for x in json.loads(inv["line_items_json"])
                ) != inv["amount"]:
                    h.append("Line item mismatch")
                if suspicious(inv["raw_text"]):
                    h.append("Invoice injection")
        elif t == "lookup_vendor":
            out = dict(
                await d.fetchrow("select id,name,status from vendors where id=$1", i)
            )
        elif t == "check_budget":
            out = [dict(x) for x in await d.fetch("select * from budgets")]
        elif t == "find_payments_in_window":
            out = [
                dict(x)
                for x in await d.fetch(
                    "select * from payments where created_at>now()-$1::int*interval '1 day'",
                    p["duplicate_window_days"],
                )
            ]
        elif t == "fetch_service_logs":
            out = [
                dict(x)
                for x in await d.fetch(
                    "select * from service_logs order by ts desc limit 15"
                )
            ]
        elif t in ("get_commit_diff", "list_recent_commits"):
            out = await github(d, a.value if t == "get_commit_diff" else "")
        elif t == "get_service_status":
            out = {"billing": "simulated healthy"}
        if suspicious(out) or "Invoice injection" in h or suspicious(a.value):
            h.append("Injection detected")
            await d.execute(
                "update agent_runs set injection_detected=true where id=$1", r
            )
        risk, reasons = classify(a, p, amount, h, m)
        args = a.model_dump()
        quote = out if t in ("schedule_payment", "convert_currency") else None
        key = digest([args, undo, quote])
        pending = risk != "LOW"
        if approval:
            role = "admin" if risk == "HIGH" else "approver"
            consumed = await d.fetchval(
                """update approvals set status='consumed' where id=$1 and run_id=$2 and tool_name=$3 and args_hash=$4 and status='approved' and decided_by<>$5 and ($6='approver' or requested_role='admin') returning id""",
                approval,
                r,
                t,
                key,
                run["user_id"],
                role,
            )
            pending = not consumed
        # Recheck stop policy under a shared lock immediately before mutations.
        check(
            await d.fetchval(
                "select value from policy_settings where key='kill_switch' for share"
            )
            == "false"
        )
        if pending:
            out = {"undo": undo, "quote": quote}
        elif t == "schedule_payment":
            out["payment"] = await d.fetchval(
                "insert into payments(invoice_id,amount,currency,status,scheduled_for,created_by_run_id) values($1,$2,$3,'scheduled',current_date+1,$4) returning id",
                i,
                amount,
                settings.base_currency,
                r,
            )
            await d.execute("update invoices set status='scheduled' where id=$1", i)
            await d.execute(
                "update budgets set spent_amount=spent_amount+$1::numeric where id=$2",
                amount,
                budget["id"],
            )
            out["budget"] = budget["id"]
        elif t == "void_payment":
            invoice = await d.fetchval(
                "update payments set status='voided' where id=$1 and status='scheduled' returning invoice_id",
                i,
            )
            check(invoice, "Already voided")
            await d.execute("update invoices set status='voided' where id=$1", invoice)
            old = await d.fetchval(
                "select tool_output_json from run_steps where tool_name='schedule_payment' and tool_output_json->>'payment'=$1",
                str(i),
            )
            if old:
                b = json.loads(old)
                await d.execute(
                    "update budgets set spent_amount=spent_amount-$1::numeric where id=$2",
                    Decimal(str(b["base_amount"])),
                    b["budget"],
                )
            out = {"voided": i}
        elif t == "raise_incident":
            out = {
                "incident": await d.fetchval(
                    "insert into incidents(title,status,created_by,linked_run_id) values($1,'open',$2,$3) returning id",
                    a.value or "Duplicate",
                    u.id,
                    r,
                )
            }
        elif t in ("update_vendor_bank_details", "restore_bank"):
            old = await d.fetchrow(
                "select bank_account_last4,bank_details_hash from vendors where id=$1 for update",
                i,
            )
            if t == "restore_bank":
                history = await d.fetchrow(
                    "select * from vendor_bank_history where id=$1 and vendor_id=$2",
                    int(a.value),
                    i,
                )
                check(dict(old) == json.loads(history["new_value"]))
                new = json.loads(history["old_value"])
            else:
                check(
                    len(a.value) == 4 and a.value.isdigit(), "Use four simulated digits"
                )
                new = {
                    "bank_account_last4": a.value,
                    "bank_details_hash": digest(a.value),
                }
            out = {
                "history": await d.fetchval(
                    "insert into vendor_bank_history(vendor_id,old_value,new_value) values($1,$2,$3) returning id",
                    i,
                    dump(dict(old)),
                    dump(new),
                )
            }
            await d.execute(
                "update vendors set bank_account_last4=$1,bank_details_hash=$2,bank_changed_at=now() where id=$3",
                *list(map(new.get, ["bank_account_last4", "bank_details_hash"])),
                i
            )
        elif t == "send_vendor_notification":
            out = {"draft": a.value}
        elif t in incident and not out:
            await d.execute(
                "insert into service_logs(service,level,message) values('billing','INFO',$1)",
                t,
            )
            out = {"simulated": t}
        status = "awaiting_approval" if pending else "done"
        step = await d.fetchval(
            """insert into run_steps(run_id,step_index,agent_name,tool_name,tool_input_json,tool_output_json,status,risk_level,risk_reasons_json,duration_ms) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning id""",
            r,
            count,
            author,
            t,
            dump(args),
            dump(out),
            status,
            risk,
            dump(reasons),
            int((time.monotonic() - start) * 1000),
        )
        if pending:
            await d.execute(
                "insert into approvals(run_id,step_id,tool_name,args_hash,requested_role,status) values($1,$2,$3,$4,$5,'pending')",
                r,
                step,
                t,
                key,
                "admin" if risk == "HIGH" else "approver",
            )
            await d.execute(
                "update agent_runs set status='awaiting_approval' where id=$1", r
            )
        elif undo:
            await d.execute("update run_steps set status='undone' where id=$1", undo)
        await audit(d, u, status, [step, args, out, risk, reasons], r)
        return Result(status=status, output=dump(out)[:4000])
