import { createDemo, profiles } from "./demo";
import { Fields, AuditDetails, label } from "./Details";
import RunDetail, { Review } from "./RunDetail";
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
import "./run.css";
import Landing, { NewUser } from "./Landing";
const live = axios.create({ baseURL: import.meta.env.VITE_API_URL });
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
  const [sandbox, setSandbox] = useState(null);
  const demo = Boolean(user?.demo);
  const api = demo ? sandbox(user) : live;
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
  if (demo) {
    delete pages["/accounts"];
    delete pages["/policy"];
  }
  function switchRole(next) {
    D(null);
    E("");
    F("");
    U(next);
    nav(next.role !== "requester" && user ? "/approvals/pending" : "/");
  }
  function exitDemo() {
    D(null);
    setSandbox(null);
    U(null);
    nav("/");
  }
  async function task(fn) {
    E("");
    B(true);
    try {
      await fn();
    } catch (e) {
      if (e.response?.status === 401) U(null);
      const detail = e.response?.data?.detail;
      E(
        Array.isArray(detail)
          ? detail.map((v) => v.msg).join(" ")
          : typeof detail === "string"
            ? detail
            : e.message,
      );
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
    if (run && x.status === "planning") F(JSON.parse(x.plan_json));
    if (path === "/policy") F(x);
    D(x);
  }
  useEffect(() => {
    D(null);
    F("");
    Q("");
    if (user) task(load);
  }, [path, user]);
  useEffect(() => {
    if (demo || !run || data?.status !== "running") return;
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
        api={live}
        explore={(profile) => {
          setSandbox(() => createDemo());
          switchRole(profile);
        }}
        enter={(auth, user) => {
          live.defaults.headers.common.Authorization = auth;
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
        if (demo) return exitDemo();
        delete live.defaults.headers.common.Authorization;
        U(null);
      }}
      refresh={() => task(load)}
      busy={busy}
    >
      {demo && (
        <div className="demoBar">
          <div>
            <b>Practice workspace</b>
            <small>Sample data only. Refresh or exit to reset.</small>
          </div>
          <label>
            Demo role
            <select
              disabled={busy}
              value={user.role}
              onChange={(e) =>
                switchRole(profiles.find((p) => p.role === e.target.value))
              }
            >
              {profiles.map((p) => (
                <option key={p.id} value={p.role}>
                  {p.name.slice(5)}
                </option>
              ))}
            </select>
          </label>
          <button disabled={busy} onClick={exitDemo}>
            Exit demo
          </button>
        </div>
      )}
      {notice}
      {!demo && path === "/accounts" && user.role === "admin" && (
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
                  {demo ? (
                    <p>
                      Choose a sample invoice to try the approval rules. Each
                      run is independent.
                    </p>
                  ) : (
                    <>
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
                            F((await api.post("/invoices/upload", f)).data),
                          );
                        }}
                      />
                      {Array.isArray(draft?.items) && (
                        <>
                          <b>What I understood · correct before saving</b>
                          <Fields data={draft} change={F} invoice />
                          <button
                            onClick={() =>
                              task(async () => {
                                await api.post("/invoices", draft);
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
                      : demo
                        ? "Review and schedule the selected invoice"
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
                    <input
                      type="number"
                      name="payment"
                      readOnly={demo}
                      defaultValue={2}
                    />
                  </label>
                )}
                <button>Preview plan →</button>
              </form>
            </section>
          )}
          {run && data.steps && (
            <RunDetail
              {...{ data, user, post, draft, F, Amounts, money, busy }}
              refresh={() => task(load)}
              start={() =>
                task(async () => {
                  if (!demo)
                    await api.patch(path + "/plan", {
                      actions: draft,
                    });
                  await api.post(path + "/start");
                  await load();
                })
              }
            />
          )}
          {path === "/approvals/pending" &&
            Array.isArray(data) &&
            data.map((x) => (
              <Review
                key={x.id}
                demo={demo}
                x={x}
                Amounts={Amounts}
                form={form(async (v) => {
                  await api.post("/approvals/" + x.id + "/decide", {
                    ...v,
                    edit: v.decision === "edit" ? JSON.parse(v.edit) : null,
                  });
                  await load();
                })}
              />
            ))}
          {!demo && path === "/policy" && (
            <section>
              <h2>Approval limits · INR (₹)</h2>
              <p>
                Low up to {money(data.low_max)} · Medium up to{" "}
                {money(data.medium_max)}
              </p>
              <Fields data={draft} change={F} />
              <button
                onClick={() =>
                  task(async () => {
                    await api.put(path, draft);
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
              {!demo && (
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
                </>
              )}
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
                      {new Date(x.ts).toLocaleString("en-IN")} ·{" "}
                      {label(x.event_type)} {x.run_id && " · Run #" + x.run_id}
                    </summary>
                    <AuditDetails event={x} />
                  </details>
                ))}
            </>
          )}
          {Array.isArray(data) && !data.length && (
            <section>
              {demo && path === "/approvals/pending"
                ? "No requests awaiting your review. Switch to Requester to start another run."
                : "No records yet."}
            </section>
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
