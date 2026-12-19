import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Clock3,
  FileText,
  ShieldCheck,
  Square,
  Play,
  RefreshCw,
  RotateCcw,
  TriangleAlert,
  Activity,
  Layers,
  ClipboardCheck,
  CircleX,
  Undo2,
  Timer,
  Wallet,
  ScanSearch,
  Landmark,
  Send,
  GitBranch,
  ScrollText,
} from "lucide-react";
import "@fontsource-variable/plus-jakarta-sans/index.css";

const tools = {
  get_invoice: ["Retrieve invoice", FileText],
  detect_duplicates: ["Check for duplicates", ScanSearch],
  check_budget: ["Check budget", Landmark],
  schedule_payment: ["Schedule payment", Send],
  fetch_service_logs: ["Inspect service logs", ScrollText],
  list_recent_commits: ["Review recent commits", GitBranch],
  get_commit_diff: ["Inspect code changes", GitBranch],
  find_payments_in_window: ["Find recent payments", Wallet],
  void_payment: ["Void payment", Undo2],
};
const text = (x) =>
  String(x || "")
    .replaceAll("_", " ")
    .replace(/^./, (c) => c.toUpperCase());
const read = (v, fallback = {}) => {
  if (!v) return fallback;
  try {
    return typeof v === "string" ? (JSON.parse(v) ?? fallback) : v;
  } catch {
    return fallback;
  }
};
const statusName = (s) =>
  ({
    done: "Completed",
    planning: "Plan ready",
    awaiting_approval: "Awaiting approval",
  })[s] || text(s);
const reasons = (s) => read(s.risk_reasons_json, []).join(" · ");
const title = (t) => tools[t]?.[0] || text(t);
const format = (v) => JSON.stringify(v, null, 2);

function Badge({ status }) {
  return (
    <span className={"state " + status}>
      <i />
      {statusName(status)}
    </span>
  );
}
function Step({ s, post, undoable, Amounts }) {
  const Icon = tools[s.tool_name]?.[1] || Layers;
  const State =
    {
      done: Check,
      awaiting_approval: Clock3,
      failed: CircleX,
      rejected: CircleX,
      undone: Undo2,
    }[s.status] || Activity;
  const out = read(s.tool_output_json);
  const reversible = [
    "schedule_payment",
    "rollback_deployment",
    "update_vendor_bank_details",
  ].includes(s.tool_name);
  return (
    <div className={"event " + s.status}>
      <span className="node">
        <State size={16} />
      </span>
      <details className="entry">
        <summary>
          <div className="line">
            <Icon size={17} />
            <b>{title(s.tool_name)}</b>
            <span className={"riskTag " + s.risk_level}>
              {text(s.risk_level?.toLowerCase())} risk
            </span>
            <ChevronDown size={16} className="expand" />
          </div>
          <div className="byline">
            <span>{text(s.agent_name)}</span>
            <span>{s.duration_ms ?? 0} ms</span>
            <span>{statusName(s.status)}</span>
          </div>
          {s.status === "awaiting_approval" && (
            <div className="why">{reasons(s)}</div>
          )}
        </summary>
        <div className="payload">
          <p>{reasons(s)}</p>
          <Amounts raw={s.tool_output_json} />
          <small>
            {reversible ? "Reversible with approval" : "Cannot be undone"}
          </small>
          <h4>Tool input · {s.tool_name}</h4>
          <pre>{format(read(s.tool_input_json))}</pre>
          <h4>Result</h4>
          <pre>{format(out)}</pre>
        </div>
      </details>
      {s.status === "done" && reversible && undoable && (
        <button
          className="undoRun"
          onClick={() => post("/steps/" + s.id + "/undo")}
        >
          <Undo2 />
          Request undo
        </button>
      )}
    </div>
  );
}
export default function RunDetail({
  data,
  user,
  post,
  start,
  draft,
  F,
  Amounts,
  money,
  refresh,
  busy,
}) {
  const { steps, status, kind, id, goal } = data;
  const owner = data.user_id === user.id;
  const pending = status === "awaiting_approval";
  const active = ["planning", "running", "awaiting_approval"].includes(status);
  const waiting = pending
    ? steps.findLast((s) => s.status === "awaiting_approval")
    : null;
  const high = waiting?.risk_level === "HIGH";
  const eligible =
    !owner && (user.role === "admin" || (!high && user.role === "approver"));
  const invoice = read(
    steps.find((s) => s.tool_name === "get_invoice" && s.status === "done")
      ?.tool_output_json,
  );
  const pay = read(
    steps.findLast(
      (s) =>
        s.tool_name === "schedule_payment" &&
        ["done", "awaiting_approval", "undone"].includes(s.status),
    )?.tool_output_json,
  );
  const amount = pay.quote || pay;
  const finance = kind === "finance";
  const done = steps.filter((s) => s.status === "done").length;
  const plan = read(data.plan_json, []);
  const summary = data.final_summary;
  const desk = finance ? "Finance desk" : "Incident desk";
  const DeskIcon = finance ? Wallet : Activity;
  return (
    <div className="rd">
      <div className="rdTop">
        <Link to="/">
          <ArrowLeft />
          Dashboard
        </Link>
        <span>/</span>Run #{id}
        <button
          onClick={refresh}
          disabled={busy}
          aria-label="Refresh run"
          title="Refresh run"
        >
          <RefreshCw />
        </button>
      </div>
      <div className="rdTitle">
        <h1>{goal}</h1>
        <Badge status={status} />
      </div>
      <div className="rdMeta">
        <DeskIcon />
        {desk}
        <span>·</span>
        <Clock3 />
        {new Date(data.created_at).toLocaleString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric",
          hour: "numeric",
          minute: "2-digit",
        })}
      </div>
      {data.injection_detected && (
        <div className="danger">
          <TriangleAlert />
          Suspicious instructions detected. Admin review required.
        </div>
      )}
      <div className="rdGrid">
        <div className="sequence">
          <div className="timelineHead">
            <h2>{status === "planning" ? "Proposed plan" : "Run timeline"}</h2>
            <small>
              {status === "planning"
                ? plan.length + " steps"
                : done + " completed"}
            </small>
          </div>
          {status === "planning" ? (
            <>
              {plan.map((a, i) => (
                <div key={i} className="planItem">
                  <span>{i + 1}</span>
                  <b>{title(a.tool)}</b>
                  <small>Target #{a.target}</small>
                </div>
              ))}
              {owner && (
                <details className="editPlan">
                  <summary>Edit plan JSON</summary>
                  <textarea
                    aria-label="Plan JSON"
                    value={draft}
                    onChange={(e) => F(e.target.value)}
                  />
                </details>
              )}
            </>
          ) : steps.length ? (
            steps.map((s) => (
              <Step
                key={s.id}
                s={s}
                post={post}
                undoable={owner && !active}
                Amounts={Amounts}
              />
            ))
          ) : (
            <p className="muted">
              {status === "running"
                ? "Waiting for the first result…"
                : "No steps recorded."}
            </p>
          )}
        </div>
        <div className="runSide">
          <div className="receipt">
            <div className="receiptHead">
              <span>
                <DeskIcon />
              </span>
              {finance ? "Payment overview" : "Incident overview"}
            </div>
            {finance &&
            (amount.base_amount != null || invoice.amount != null) ? (
              <>
                <div className="rupees">
                  {money(
                    amount.base_amount ?? invoice.amount,
                    amount.currency || invoice.currency,
                  )}
                </div>
                <p>
                  {invoice.invoice_number || "Simulated payment"}
                  {amount.source_currency && amount.source_currency !== "INR"
                    ? " · " +
                      money(amount.source_amount, amount.source_currency)
                    : ""}
                </p>
              </>
            ) : (
              <h2>
                {desk} · #{id}
              </h2>
            )}
            <div className="receiptLine">
              <Timer /> Step time{" "}
              <b>
                {(
                  steps.reduce((a, s) => a + Number(s.duration_ms || 0), 0) /
                  1000
                ).toFixed(2)}{" "}
                s
              </b>
            </div>
          </div>
          <div className="nextStep">
            {pending ? (
              <>
                <h2>
                  <ClipboardCheck />
                  Approval required
                </h2>
                <p>
                  {high ? "An admin" : "An approver or admin"} must review this step before the run can continue.{" "}
                  {owner
                    ? "You can’t approve your own run."
                    : !eligible
                      ? "You don’t have permission to approve this step."
                      : ""}
                </p>
                {eligible && (
                  <Link className="primaryRun" to="/approvals/pending">
                    Review queue <ArrowRight />
                  </Link>
                )}
              </>
            ) : (
              <>
                <h2>
                  <ShieldCheck />
                  {active ? "Next step" : "Run summary"}
                </h2>
                <p>
                  {status === "planning"
                    ? owner
                      ? "Check the proposed steps and target IDs before starting."
                      : "Only the requester can start this plan."
                    : status === "running"
                      ? "The timeline updates as each step finishes."
                      : summary?.startsWith("Offline demo")
                        ? statusName(status)
                        : summary || statusName(status)}
                </p>
                {status === "planning" &&
                  summary &&
                  !summary.startsWith("Offline demo") && (
                    <details>
                      <summary>Agent notes</summary>
                      <p>{summary}</p>
                    </details>
                  )}
                {status === "planning" && owner && (
                  <button
                    disabled={busy}
                    className="primaryRun"
                    onClick={start}
                  >
                    <Play />
                    Save and start
                  </button>
                )}
              </>
            )}
            {active ? (
              <button
                className="stopRun"
                onClick={() => post("/runs/" + id + "/stop")}
              >
                <Square />
                Stop run
              </button>
            ) : (
              <button
                className="primaryRun"
                onClick={() => post("/runs/" + id + "/rerun")}
              >
                <RotateCcw />
                Plan again
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function Review({ x, form, Amounts }) {
  const [decision, set] = useState("approve");
  return (
    <div className="rd review">
      <div className="rdTitle">
        <Link to={"/runs/" + x.run_id}>
          Run #{x.run_id} · {title(x.tool_name)}
        </Link>
        <Badge status="awaiting_approval" />
      </div>
      <h2>{x.goal}</h2>
      <Amounts raw={x.tool_output_json} />
      <p>{reasons(x)}</p>
      <details>
        <summary>Original input</summary>
        <pre>{format(read(x.tool_input_json))}</pre>
      </details>
      <form onSubmit={form}>
        <label>
          Decision
          <select
            name="decision"
            value={decision}
            onChange={(e) => set(e.target.value)}
          >
            <option value="approve">Approve</option>
            <option value="edit">Edit and approve</option>
            <option value="reject">Reject</option>
          </select>
        </label>
        {decision === "edit" && (
          <label>
            Edited input
            <textarea
              name="edit"
              defaultValue={format(read(x.tool_input_json))}
            />
          </label>
        )}
        <label>
          {decision === "reject"
            ? "Reason for rejection"
            : "Comment (optional)"}
          <input name="comment" required={decision === "reject"} />
        </label>
        <button className="primaryRun">
          Submit decision <ArrowRight />
        </button>
      </form>
    </div>
  );
}
