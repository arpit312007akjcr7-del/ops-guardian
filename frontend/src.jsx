import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Link,
  useNavigate,
  useLocation,
} from "react-router-dom";
import axios from "axios";
import "./style.css";
import { Workspace, Dashboard } from "./Workspace";
import Landing, { NewUser } from "./Landing";
const api = axios.create({ baseURL: import.meta.env.VITE_API_URL });
const pretty = (x) => JSON.stringify(x, null, 2);
function money(value, currency = "INR") {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    minimumFractionDigits: Number.isInteger(Number(value)) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
}
function Amounts({ raw }) {
  const data = JSON.parse(raw || "null");
  if (!data) return null;
  const entries = Array.isArray(data) ? data : [data.quote || data];
  return entries.map((item, index) => {
    if (!item?.currency) return null;
    if (item.limit_amount != null)
      return (
        <p key={index}>
          {item.department} · {money(item.spent_amount, item.currency)} of{" "}
          {money(item.limit_amount, item.currency)} spent
        </p>
      );
    const value = item.base_amount ?? item.amount;
    if (value == null) return null;
    return (
      <p key={index}>
        <b>{money(value, item.currency)}</b>
        {item.source_currency && item.source_currency !== item.currency && (
          <>
            {" "}
            · from {money(item.source_amount, item.source_currency)} (
            {item.rate_source})
          </>
        )}
      </p>
    );
  });
}
function App() {
  const [user, U] = useState(null),
    [data, D] = useState(null),
    [error, E] = useState(""),
    [draft, F] = useState(""),
    [filter, Q] = useState(""),
    [busy, B] = useState(false);
  const nav = useNavigate(),
    path = useLocation().pathname,
    run = path.startsWith("/runs/");
  const pages = {
    "/": "Dashboard",
    "/finance": "Finance desk",
    "/incident": "Incident desk",
    ...(user && user.role !== "requester"
      ? { "/approvals/pending": "Approvals" }
      : {}),
    ...(user?.role === "admin"
      ? { "/audit": "Audit log", "/policy": "Policy", "/accounts": "Accounts" }
      : {}),
  };
  async function task(fn) {
    E("");
    B(true);
    try {
      await fn();
    } catch (e) {
      if (e.response?.status === 401) U(null);
      E(JSON.stringify(e.response?.data?.detail || e.message));
    } finally {
      B(false);
    }
  }
  async function load() {
    if (path === "/accounts") return;
    let x = (
      await api.get(
        path === "/"
          ? "/runs"
          : path === "/finance"
            ? "/invoices"
            : path === "/incident"
              ? "/incidents"
              : path,
      )
    ).data;
    if (path === "/") {
      let steps = (
        await Promise.all(x.slice(0, 20).map((r) => api.get("/runs/" + r.id)))
      ).flatMap((r) => r.data.steps);
      x = {
        runs: x,
        chart: ["LOW", "MEDIUM", "HIGH"].map((name) => ({
          name,
          steps: steps.filter((s) => s.risk_level === name).length,
        })),
      };
    }
    if (run && x.status === "planning") F(pretty(JSON.parse(x.plan_json)));
    if (path === "/policy") F(pretty(x));
    D(x);
  }
  useEffect(() => {
    D(null);
    F("");
    Q("");
    if (user) task(load);
  }, [path, user]);
  useEffect(() => {
    if (!run || data?.status !== "running") return;
    const c = new AbortController();
    task(async () => {
      let res = await fetch(api.defaults.baseURL + path + "/stream", {
        headers: { Authorization: api.defaults.headers.common.Authorization },
        signal: c.signal,
      });
      if (!res.ok) throw Error("Stream interrupted");
      let buffer = "";
      for await (const chunk of res.body.pipeThrough(new TextDecoderStream())) {
        buffer += chunk;
        let parts = buffer.split("\n\n");
        buffer = parts.pop();
        for (let p of parts) D(JSON.parse(p.slice(6)));
      }
    });
    return () => c.abort();
  }, [path, data?.status]);
  const form = (fn) => (e) => {
    e.preventDefault();
    let v = Object.fromEntries(new FormData(e.currentTarget));
    task(() => fn(v));
  };
  const post = (url, body) =>
    task(async () => {
      let res = await api.post(url, body);
      if (res.data?.id) nav("/runs/" + res.data.id);
      else await load();
    });
  const notice = (
    <>
      {error && <section className="error">{error}</section>}
      {busy && <small>Working…</small>}
    </>
  );
  if (!user)
    return (
      <Landing
        api={api}
        enter={(auth, user) => {
          api.defaults.headers.common.Authorization = auth;
          U(user);
          nav("/");
        }}
      />
    );
  return (
    <Workspace
      pages={pages}
      user={user}
      path={path}
      logout={() => {
        delete api.defaults.headers.common.Authorization;
        U(null);
      }}
      refresh={() => task(load)}
      busy={busy}
    >
      {notice}
      {path === "/accounts" && user.role === "admin" && (
        <section style={{ maxWidth: 480 }}>
          <h2>New workspace account</h2>
          <NewUser
            busy={busy}
            create={(v) =>
              task(async () => {
                await api.post("/auth/register", v);
                alert("Account created. Sign out to use the new login.");
                nav("/");
              })
            }
          />
        </section>
      )}
      {data && (
        <>
          {path === "/" && data.runs && <Dashboard data={data} />}
          {["/finance", "/incident"].includes(path) && Array.isArray(data) && (
            <section>
              {path === "/finance" && (
                <>
                  <h2>Invoices · INR (₹)</h2>
                  <p>
                    Foreign invoices are converted to rupees before payment.
                  </p>
                  <br />
                  <b>Extract invoice with Gemini</b>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,application/pdf"
                    onChange={(e) => {
                      let f = new FormData();
                      f.append("file", e.target.files[0]);
                      task(async () =>
                        F(pretty((await api.post("/invoices/upload", f)).data)),
                      );
                    }}
                  />
                  {draft && (
                    <>
                      <b>What I understood · correct before saving</b>
                      <textarea
                        value={draft}
                        onChange={(e) => F(e.target.value)}
                      />
                      <button
                        onClick={() =>
                          task(async () => {
                            await api.post("/invoices", JSON.parse(draft));
                            F("");
                            await load();
                          })
                        }
                      >
                        Save invoice
                      </button>
                    </>
                  )}
                </>
              )}
              <form
                onSubmit={form(async (v) =>
                  nav(
                    "/runs/" +
                      (
                        await api.post("/runs", {
                          ...v,
                          kind: path.slice(1),
                        })
                      ).data.id,
                  ),
                )}
              >
                Goal or alert
                <input
                  name="goal"
                  required
                  defaultValue={
                    path === "/incident"
                      ? "Duplicate vendor payouts detected"
                      : ""
                  }
                />
                {path === "/finance" ? (
                  <select name="invoice">
                    {data.map((i) => (
                      <option key={i.id} value={i.id}>
                        #{i.id} · {i.invoice_number} ·{" "}
                        {money(i.amount, i.currency)} · {i.status}
                      </option>
                    ))}
                  </select>
                ) : (
                  <label>
                    Suspected duplicate payment ID
                    <input type="number" name="payment" defaultValue={2} />
                  </label>
                )}
                <button>Preview plan →</button>
              </form>
            </section>
          )}
          {run && data.steps && (
            <>
              {data.injection_detected && (
                <section className="error">
                  Untrusted instructions detected · Admin review required
                </section>
              )}
              <h2>
                {data.goal} · <b>{data.status}</b>
              </h2>
              <p>{data.final_summary}</p>
              {data.status === "planning" && user.id === data.user_id && (
                <>
                  <h2>Approval limits · INR (₹)</h2>
                  <p>
                    Low up to {money(data.low_max)} · Medium up to{" "}
                    {money(data.medium_max)}
                  </p>
                  <textarea value={draft} onChange={(e) => F(e.target.value)} />
                  <button
                    onClick={() =>
                      task(async () => {
                        await api.patch(path + "/plan", {
                          actions: JSON.parse(draft),
                        });
                        await api.post(path + "/start");
                        await load();
                      })
                    }
                  >
                    Save and start
                  </button>
                </>
              )}
              {["running", "awaiting_approval", "planning"].includes(
                data.status,
              ) ? (
                <button className="stop" onClick={() => post(path + "/stop")}>
                  ■ STOP
                </button>
              ) : (
                <button onClick={() => post(path + "/rerun")}>
                  Plan again
                </button>
              )}
              {data.status === "awaiting_approval" &&
                user.role !== "requester" && (
                  <Link className="link" to="/approvals/pending">
                    Review queue
                  </Link>
                )}
              {data.steps.map((s) => (
                <article key={s.id}>
                  <small>
                    {s.agent_name} · {s.duration_ms} ms · {s.status}
                  </small>
                  <p>
                    <b>{s.tool_name}</b> ·{" "}
                    <b className={s.risk_level}>{s.risk_level}</b>
                  </p>
                  {JSON.parse(s.risk_reasons_json).join(" · ")}
                  <Amounts raw={s.tool_output_json} />
                  <details>
                    <summary>Input and result</summary>
                    <pre>{pretty(JSON.parse(s.tool_input_json))}</pre>
                    <pre>{pretty(JSON.parse(s.tool_output_json))}</pre>
                  </details>
                  {s.status === "done" &&
                    ([
                      "schedule_payment",
                      "rollback_deployment",
                      "update_vendor_bank_details",
                    ].includes(s.tool_name) ? (
                      <button onClick={() => post("/steps/" + s.id + "/undo")}>
                        Request undo
                      </button>
                    ) : (
                      <small>Cannot be undone</small>
                    ))}
                </article>
              ))}
            </>
          )}
          {path === "/approvals/pending" &&
            Array.isArray(data) &&
            data.map((x) => (
              <article key={x.id}>
                <Link to={"/runs/" + x.run_id}>
                  #{x.run_id} · {x.goal}
                </Link>
                <p>{x.risk_reasons_json}</p>
                <Amounts raw={x.tool_output_json} />
                <pre>{x.tool_input_json}</pre>
                <form
                  onSubmit={form(async (v) => {
                    await api.post("/approvals/" + x.id + "/decide", {
                      ...v,
                      edit: v.decision === "edit" ? JSON.parse(v.edit) : null,
                    });
                    await load();
                  })}
                >
                  <textarea
                    name="edit"
                    defaultValue={pretty(JSON.parse(x.tool_input_json))}
                  />
                  <select name="decision">
                    <option>approve</option>
                    <option>edit</option>
                    <option>reject</option>
                  </select>
                  <input
                    name="comment"
                    placeholder="Reason (required to reject)"
                  />
                  <button>Submit decision</button>
                </form>
              </article>
            ))}
          {path === "/policy" && (
            <section>
              <h2>Approval limits · INR (₹)</h2>
              <p>
                Low up to {money(data.low_max)} · Medium up to{" "}
                {money(data.medium_max)}
              </p>
              <textarea value={draft} onChange={(e) => F(e.target.value)} />
              <button
                onClick={() =>
                  task(async () => {
                    await api.put(path, JSON.parse(draft));
                    await load();
                  })
                }
              >
                Save policy
              </button>
              <button
                className="stop"
                onClick={() =>
                  post("/admin/kill-switch?enabled=" + !data.kill_switch)
                }
              >
                {data.kill_switch ? "Release stop" : "Stop all tools"}
              </button>
            </section>
          )}
          {path === "/audit" && Array.isArray(data) && (
            <>
              <button
                onClick={() =>
                  task(async () =>
                    alert(
                      (await api.get("/audit/verify")).data.valid
                        ? "Chain verified"
                        : "Mismatch",
                    ),
                  )
                }
              >
                Verify chain
              </button>
              <button
                onClick={() =>
                  task(async () => {
                    let a = document.createElement("a");
                    a.href = URL.createObjectURL(
                      new Blob([(await api.get("/audit/export")).data]),
                    );
                    a.download = "audit.csv";
                    a.click();
                  })
                }
              >
                Export CSV
              </button>
              <input
                placeholder="Filter events"
                onChange={(e) => Q(e.target.value)}
              />
              {data
                .filter((x) => pretty(x).includes(filter))
                .reverse()
                .map((x) => (
                  <details key={x.id}>
                    <summary>
                      {x.ts} · {x.event_type} · #{x.run_id}
                    </summary>
                    <pre>{pretty(x)}</pre>
                  </details>
                ))}
            </>
          )}
          {Array.isArray(data) && !data.length && (
            <section>No records yet.</section>
          )}
        </>
      )}
    </Workspace>
  );
}
createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
