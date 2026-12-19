import React from "react";
import "./details.css";

export const label = (value) =>
  String(value ?? "")
    .replaceAll("_", " ")
    .replace(/^./, (c) => c.toUpperCase());
const choices = {
  finance: [
    "get_invoice",
    "detect_duplicates",
    "lookup_vendor",
    "check_budget",
    "convert_currency",
    "schedule_payment",
    "update_vendor_bank_details",
    "send_vendor_notification",
    "find_payments_in_window",
    "void_payment",
    "raise_incident",
  ],
  incident: [
    "list_recent_commits",
    "get_commit_diff",
    "fetch_service_logs",
    "get_service_status",
    "find_payments_in_window",
    "rollback_deployment",
    "restart_service",
    "void_payment",
  ],
};
const reference = (tool) =>
  ({
    get_invoice: "Invoice",
    detect_duplicates: "Invoice",
    convert_currency: "Invoice",
    schedule_payment: "Invoice",
    lookup_vendor: "Vendor",
    update_vendor_bank_details: "Vendor",
    void_payment: "Payment",
    restore_bank: "Vendor",
  })[tool];
const valueLabels = {
  get_commit_diff: "Commit reference",
  update_vendor_bank_details: "Last four digits",
  send_vendor_notification: "Draft message",
  raise_incident: "Incident title",
};
function Facts({ rows }) {
  return (
    <dl className="facts">
      {rows
        .filter(([, v]) => v !== null && v !== undefined && v !== "")
        .map(([k, v], i) => (
          <div key={i}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
    </dl>
  );
}
export function Summary({
  action = {},
  result = {},
  status,
  risk,
  invoice,
  Amounts,
  raw,
}) {
  const ref = reference(action.tool);
  const rows = [];
  if (ref)
    rows.push([
      ref,
      ref === "Invoice" &&
      invoice?.id === action.target &&
      invoice.invoice_number
        ? invoice.invoice_number
        : "#" + action.target,
    ]);
  if (action.value)
    rows.push([valueLabels[action.tool] || "Details", action.value]);
  if (status === "awaiting_approval")
    rows.push([
      "Approval needed",
      risk === "HIGH" ? "Administrator" : "Approver or administrator",
    ]);
  if (result.undo) rows.push(["Undo requested", "Step #" + result.undo]);
  if (result.payment) rows.push(["Scheduled payment", "#" + result.payment]);
  if (result.voided) rows.push(["Voided payment", "#" + result.voided]);
  if (result.incident) rows.push(["Incident", "#" + result.incident]);
  if (result.invoice_number && invoice?.id !== action.target)
    rows.push(["Invoice number", result.invoice_number]);
  if (result.due_date) rows.push(["Due date", result.due_date]);
  if (result.vendor_status)
    rows.push(["Vendor status", label(result.vendor_status)]);
  if (result.changed) rows.push(["Bank details", "Recently changed"]);
  if (result.duplicate != null)
    rows.push([
      "Duplicate check",
      result.duplicate ? "Possible duplicate" : "No duplicate found",
    ]);
  if (result.name) rows.push(["Name", result.name]);
  if (result.status) rows.push(["Status", label(result.status)]);
  if (result.billing) rows.push(["Billing", label(result.billing)]);
  if (result.draft) rows.push(["Draft", result.draft]);
  if (result.simulated)
    rows.push(["Simulated action", label(result.simulated)]);
  if (result.history) rows.push(["Bank change recorded", "#" + result.history]);
  if (
    result.quote?.rate_source === "demo fallback" ||
    result.rate_source === "demo fallback"
  )
    rows.push(["Conversion", "Estimated rate"]);
  const items = Array.isArray(result) ? result : [result];
  return (
    <>
      <div className="amountList">
        <Amounts raw={raw} />
      </div>
      <Facts rows={rows} />
      {items.map((r, i) =>
        r?.message ? (
          <div className="evidence" key={i}>
            <b>
              {r.service} · {r.level}
            </b>{" "}
            {r.message}
          </div>
        ) : r?.commit || r?.files ? (
          <div className="evidence" key={i}>
            {r.commit?.message || "Changed files"} · {r.sha?.slice(0, 8)}
            {r.files?.map((f) => (
              <div key={f.filename}>
                {f.filename} {f.status}
              </div>
            ))}
          </div>
        ) : null,
      )}
      {Array.isArray(result) && !result.length && <p>No matching records.</p>}
    </>
  );
}

function Field({ title, value, change, type = "text", ...props }) {
  return (
    <label>
      {title}
      <input
        type={type}
        value={value ?? ""}
        onChange={(e) =>
          change(
            type === "number" && e.target.value !== ""
              ? Number(e.target.value)
              : e.target.value,
          )
        }
        {...props}
      />
    </label>
  );
}
export function ActionFields({ action, change, kind }) {
  const set = (key, value) => change({ ...action, [key]: value });
  const ref = reference(action.tool);
  return (
    <div className="cleanForm">
      {kind && (
        <label>
          Action
          <select
            value={action.tool}
            onChange={(e) =>
              change({ ...action, tool: e.target.value, value: "" })
            }
          >
            {choices[kind].map((t) => (
              <option key={t} value={t}>
                {label(t)}
              </option>
            ))}
          </select>
        </label>
      )}
      {ref && (
        <Field
          title={ref + " ID"}
          type="number"
          min="1"
          required
          value={action.target}
          change={(x) => set("target", x)}
        />
      )}
      {(valueLabels[action.tool] || action.value) && (
        <Field
          title={valueLabels[action.tool] || "Details"}
          value={action.value}
          maxLength={200}
          change={(x) => set("value", x)}
        />
      )}
      <label>
        Suggested risk
        <select
          value={action.risk}
          onChange={(e) => set("risk", e.target.value)}
        >
          {["LOW", "MEDIUM", "HIGH"].map((x) => (
            <option value={x} key={x}>
              {label(x.toLowerCase())}
            </option>
          ))}
        </select>
      </label>
      <Field
        title="Confidence (0 to 1)"
        type="number"
        step="any"
        min="0"
        max="1"
        required
        value={action.confidence}
        change={(x) => set("confidence", x)}
      />
    </div>
  );
}
export function PlanEditor({ plan, change, kind }) {
  const update = (i, a) => change(plan.map((v, j) => (i === j ? a : v)));
  function move(i, j) {
    const next = plan.slice();
    [next[i], next[j]] = [next[j], next[i]];
    change(next);
  }
  return (
    <div className="planFields">
      {plan.map((a, i) => (
        <fieldset key={i}>
          <legend>Step {i + 1}</legend>
          <ActionFields action={a} kind={kind} change={(x) => update(i, x)} />
          <div className="miniOps">
            <button disabled={!i} onClick={() => move(i, i - 1)}>
              Move up
            </button>
            <button
              disabled={i === plan.length - 1}
              onClick={() => move(i, i + 1)}
            >
              Move down
            </button>
            <button
              disabled={plan.length === 1}
              onClick={() => change(plan.filter((_, j) => j !== i))}
            >
              Remove
            </button>
          </div>
        </fieldset>
      ))}
      <button
        disabled={plan.length >= 15}
        onClick={() =>
          change([
            ...plan,
            {
              tool: choices[kind][0],
              target: 1,
              value: "",
              risk: "LOW",
              confidence: 1,
            },
          ])
        }
      >
        Add step
      </button>
    </div>
  );
}
export function Fields({ data, change, invoice = false }) {
  const fields = invoice
    ? [
        ["vendor", "Vendor"],
        ["invoice_number", "Invoice number"],
        ["amount", "Total amount", 0.01, 0.01],
        ["currency", "Currency"],
      ]
    : [
        ["low_max", "Low risk limit (₹)", 0, 1],
        ["medium_max", "Medium risk limit (₹)", 1, 1],
        ["confidence_threshold", "Minimum confidence (0 to 1)", 0, "any", 1],
        ["duplicate_window_days", "Duplicate check window (days)", 1, 1, 3650],
      ];
  const set = (key, v) => change({ ...data, [key]: v });
  return (
    <>
      <div className="cleanForm">
        {fields.map(([key, title, min, step, max]) => (
          <Field
            key={key}
            title={title}
            type={min === undefined ? "text" : "number"}
            min={min}
            step={step}
            max={max}
            value={data[key]}
            change={(x) => set(key, key === "currency" ? x.toUpperCase() : x)}
          />
        ))}
      </div>
      {invoice && (
        <>
          <div className="cleanForm">
            {data.items.map((v, i) => (
              <div key={i}>
                <Field
                  type="number"
                  title={"Line " + (i + 1) + " amount"}
                  value={v}
                  step=".01"
                  change={(x) =>
                    set(
                      "items",
                      data.items.map((item, j) => (j === i ? x : item)),
                    )
                  }
                />
                {data.items.length > 1 && (
                  <button
                    onClick={() =>
                      set(
                        "items",
                        data.items.filter((_, j) => j !== i),
                      )
                    }
                  >
                    Remove line
                  </button>
                )}
              </div>
            ))}
          </div>
          <button onClick={() => set("items", [...data.items, 0])}>
            Add line
          </button>
          <label>
            Invoice text
            <textarea
              value={data.raw_text}
              onChange={(e) => set("raw_text", e.target.value)}
            />
          </label>
        </>
      )}
    </>
  );
}
export function AuditDetails({ event }) {
  const payload =
    typeof event.payload_json === "string"
      ? JSON.parse(event.payload_json)
      : event.payload_json;
  const step = Array.isArray(payload) && typeof payload[1]?.tool === "string";
  const activity = step ? payload[1] : payload;
  return (
    <Facts
      rows={[
        ["Event ID", event.id],
        [
          "Actor",
          label(event.actor_type) +
            (event.actor_id ? " #" + event.actor_id : ""),
        ],
        ["Action", activity?.tool && label(activity.tool)],
        ["Reference", activity?.target],
        ["Goal", activity?.goal],
        ["Risk", step ? payload[3] : null],
        ["Reason", step ? payload[4]?.join(" · ") : null],
        ["Comment", activity?.comment],
        ["Summary", typeof payload === "string" ? payload : null],
        ["Low risk limit", activity?.low_max],
        ["Medium risk limit", activity?.medium_max],
        [
          "Global stop",
          typeof payload === "boolean"
            ? payload
              ? "Enabled"
              : "Disabled"
            : null,
        ],
      ]}
    />
  );
}
