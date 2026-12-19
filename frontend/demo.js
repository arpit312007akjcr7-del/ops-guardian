// Public sample profiles only. No tokens, storage or network access.
export const profiles = ["requester", "approver", "admin"].map((role, i) => ({
  id: i + 1,
  role,
  name: "Demo " + role[0].toUpperCase() + role.slice(1),
  demo: true,
  email: role + "@demo.invalid",
}));
export const demoPass = "Explore-Ops-2026!";
const invoices = [
  [1042, "Acme", 45000],
  [1043, "Cedar", 150000],
  [1056, "River", 30000, "Vendor flagged"],
  [1051, "Cedar", 40000, "Injection detected"],
  [1046, "Vista", 60000, "Line item mismatch"],
  [1050, "Acme", 1000000, "Budget exceeded"],
].map(([number, name, amount, flag], i) => ({
  id: i + 1,
  invoice_number: "INV-" + number,
  name,
  amount,
  flag,
  currency: "INR",
  status: "Sample · " + name,
}));
const now = () => new Date().toISOString();
const response = (data) => ({ data: structuredClone(data) });
const action = (tool, target) => ({
  tool,
  target,
  risk: "LOW",
  confidence: 1,
  value: "",
});

export function createDemo() {
  const runs = [],
    audit = [];
  let sequence = 0;
  function record(actor, r, event_type, payload) {
    audit.push({
      id: audit.length + 1,
      ts: now(),
      run_id: r.id,
      actor_id: actor.id,
      actor_type: actor.role,
      event_type,
      payload_json: JSON.stringify(payload),
    });
  }
  function create(actor, { kind, invoice, payment, goal }) {
    const finance = kind === "finance";
    const item = finance
      ? invoices.find((i) => i.id === Number(invoice))
      : null;
    if (finance && !item) throw Error("Select a sample invoice.");
    if (!finance && Number(payment) !== 2)
      throw Error("Use sample payment ID 2 for this incident.");
    const plan = (
      finance
        ? [
            "get_invoice",
            "detect_duplicates",
            "check_budget",
            "schedule_payment",
          ]
        : [
            "list_recent_commits",
            "fetch_service_logs",
            "find_payments_in_window",
            "rollback_deployment",
            "void_payment",
          ]
    ).map((tool) => action(tool, item?.id || 2));
    const r = {
      id: runs.length + 1,
      kind,
      goal,
      user_id: actor.id,
      created_at: now(),
      status: "planning",
      steps: [],
      item,
      plan_json: JSON.stringify(plan),
    };
    runs.unshift(r);
    record(actor, r, "created", { goal });
    return r;
  }
  function advance(actor, r) {
    const i = r.item;
    const results = {
      get_invoice: i,
      detect_duplicates: { duplicate: false },
      check_budget: {
        department: "Engineering",
        limit_amount: 850000,
        spent_amount: 125000,
        currency: "INR",
      },
      schedule_payment: { quote: { base_amount: i?.amount, currency: "INR" } },
      list_recent_commits: [
        { commit: { message: "Simplify payout retry" }, sha: "demo-002" },
      ],
      fetch_service_logs: [
        {
          service: "Billing",
          level: "Warning",
          message: "Retry scheduled a second payout for INV-1044.",
        },
      ],
      find_payments_in_window: [1, 2].map((id) => ({
        amount: 55000,
        currency: "INR",
        message: "Payment #" + id + " for INV-1044",
        service: "Billing",
        level: "Scheduled",
      })),
      rollback_deployment: {},
      void_payment: {},
    };
    const plan = JSON.parse(r.plan_json);
    for (const a of plan.slice(r.steps.length)) {
      const tool = a.tool;
      let risk = "LOW",
        reason = "Within automatic policy";
      if (tool === "schedule_payment") {
        if (i.flag) {
          risk = "HIGH";
          reason = i.flag;
          r.injection_detected = i.flag === "Injection detected";
        } else if (i.amount > 85000) {
          risk = "MEDIUM";
          reason = "Above automatic limit";
        } else results[tool].payment = r.id + 100;
      } else if (["rollback_deployment", "void_payment"].includes(tool)) {
        risk = "HIGH";
        reason = "Sensitive ledger or deployment change";
      }
      const step = {
        id: ++sequence,
        run_id: r.id,
        goal: r.goal,
        agent_name: r.kind + "_executor",
        tool_name: tool,
        tool_input_json: JSON.stringify(a),
        tool_output_json: JSON.stringify(results[tool]),
        risk_reasons_json: JSON.stringify([reason]),
        risk_level: risk,
        status: risk === "LOW" ? "done" : "awaiting_approval",
      };
      r.steps.push(step);
      record(actor, r, step.status, [
        step.id,
        a,
        results[tool],
        risk,
        [reason],
      ]);
      if (risk !== "LOW") {
        r.status = step.status;
        return;
      }
    }
    r.status = "completed";
    r.final_summary = "Simulation complete. No external changes were made.";
    record(actor, r, r.status, r.final_summary);
  }
  function pending(actor, r) {
    const s = r.steps.at(-1);
    return (
      r.status === "awaiting_approval" &&
      r.user_id !== actor.id &&
      (actor.role === "admin" ||
        (actor.role === "approver" && s.risk_level === "MEDIUM"))
    );
  }
  for (const i of invoices.slice(0, 3))
    advance(
      profiles[0],
      create(profiles[0], {
        kind: "finance",
        invoice: i.id,
        goal: "Schedule " + i.name + " payment for " + i.invoice_number,
      }),
    );
  // Explicit routes only. Unsupported features must never fall through to the live API.
  return (actor) => {
    function get(path) {
      if (path === "/runs") return response(runs);
      if (path === "/invoices") return response(invoices);
      if (path === "/incidents") return response([]);
      if (path === "/audit" && actor.role === "admin") return response(audit);
      if (path === "/approvals/pending")
        return response(
          runs.filter((r) => pending(actor, r)).map((r) => r.steps.at(-1)),
        );
      const r = runs.find((r) => path === "/runs/" + r.id);
      if (r) return response(r);
      throw Error("This page is unavailable in the demo. Open the dashboard.");
    }
    function post(path, body) {
      if (path === "/runs") return response(create(actor, body));
      const approval = runs.find(
        (r) =>
          pending(actor, r) &&
          path === "/approvals/" + r.steps.at(-1).id + "/decide",
      );
      if (approval) {
        const s = approval.steps.at(-1);
        if (!["approve", "reject"].includes(body.decision))
          throw Error("Choose approve or reject.");
        record(actor, approval, body.decision, body);
        if (body.decision === "reject") {
          s.status = "rejected";
          approval.status = "halted";
          approval.final_summary = body.comment;
        } else {
          s.status = "done";
          const result = JSON.parse(s.tool_output_json);
          if (s.tool_name === "schedule_payment")
            result.payment = 100 + approval.id;
          if (s.tool_name === "void_payment") result.voided = 2;
          if (s.tool_name === "rollback_deployment")
            result.simulated = "rollback_deployment";
          s.tool_output_json = JSON.stringify(result);
          advance(actor, approval);
        }
        return response({});
      }
      const r = runs.find((r) => path.startsWith("/runs/" + r.id + "/"));
      if (
        r &&
        path.endsWith("/start") &&
        r.status === "planning" &&
        r.user_id === actor.id
      )
        advance(actor, r);
      else if (
        r &&
        path.endsWith("/stop") &&
        ["planning", "awaiting_approval"].includes(r.status)
      ) {
        r.status = "halted";
        if (r.steps.length) r.steps.at(-1).status = "halted";
        record(actor, r, "halt", {});
      } else if (r && path.endsWith("/rerun"))
        return response(
          create(actor, {
            kind: r.kind,
            goal: r.goal,
            invoice: r.item?.id,
            payment: 2,
          }),
        );
      else throw Error("This action is unavailable in the demo.");
      return response({});
    }
    return { get, post };
  };
}
