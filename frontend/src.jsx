import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Link,
  useNavigate,
  useLocation,
} from "react-router-dom";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import axios from "axios";
import "./style.css";
const api = axios.create({ baseURL: import.meta.env.VITE_API_URL });
const pretty = (x) => JSON.stringify(x, null, 2);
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
      ? { "/audit": "Audit log", "/policy": "Policy" }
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
      <main style={{ maxWidth: 490, marginTop: "9vh" }}>
        <h1>◈ OpsGuardian</h1>
        <section>
          <b>Sign in to your workspace</b>
          <p>Simulated operations · Private demo</p>
          <form
            onSubmit={form(async (v) => {
              api.defaults.headers.common.Authorization =
                "Bearer " +
                (await api.post("/auth/login", v)).data.access_token;
              U((await api.get("/auth/me")).data);
              nav("/");
            })}
          >
            <label>
              Email
              <input name="email" type="email" required />
            </label>
            <label>
              Password
              <input name="password" type="password" required />
            </label>
            <button>Sign in →</button>
          </form>
          {notice}
        </section>
      </main>
    );
  return (
    <>
      <nav>
        <strong>◈ OpsGuardian</strong>
        {Object.entries(pages).map(([k, v]) => (
          <Link key={k} to={k}>
            {v}
          </Link>
        ))}
        <button
          onClick={() => {
            delete api.defaults.headers.common.Authorization;
            U(null);
          }}
        >
          Sign out
        </button>
      </nav>
      <main>
        <small>
          SIMULATION · {user.name} / {user.role}
        </small>
        <h1>{pages[path] || "Run #" + data?.id}</h1>
        {notice}
        {data && (
          <>
            {path === "/" && data.runs && (
              <>
                <div className="gridbox">
                  {["completed", "awaiting_approval", "halted", "failed"].map(
                    (s) => (
                      <section key={s}>
                        <small>{s.replaceAll("_", " ")}</small>
                        <h1>
                          {data.runs.filter((x) => x.status === s).length}
                        </h1>
                      </section>
                    ),
                  )}
                </div>
                <section>
                  <b>Step risk · latest 20 runs</b>
                  <ResponsiveContainer width="100%" height={170}>
                    <BarChart data={data.chart}>
                      <XAxis dataKey="name" />
                      <YAxis allowDecimals={false} />
                      <Tooltip />
                      <Bar dataKey="steps" fill="#0a8475" radius={5} />
                    </BarChart>
                  </ResponsiveContainer>
                </section>
                {data.runs.map((x) => (
                  <Link key={x.id} to={"/runs/" + x.id}>
                    <article>
                      <b>
                        #{x.id} · {x.goal}
                      </b>
                      <p>
                        {x.kind} / {x.status}
                      </p>
                    </article>
                  </Link>
                ))}
              </>
            )}
            {["/finance", "/incident"].includes(path) &&
              Array.isArray(data) && (
                <section>
                  {path === "/finance" && (
                    <>
                      <b>Extract invoice with Gemini</b>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,application/pdf"
                        onChange={(e) => {
                          let f = new FormData();
                          f.append("file", e.target.files[0]);
                          task(async () =>
                            F(
                              pretty(
                                (await api.post("/invoices/upload", f)).data,
                              ),
                            ),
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
                            #{i.id} · {i.invoice_number} · {i.currency}{" "}
                            {i.amount} · {i.status}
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
                    <textarea
                      value={draft}
                      onChange={(e) => F(e.target.value)}
                    />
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
                        <button
                          onClick={() => post("/steps/" + s.id + "/undo")}
                        >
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
      </main>
    </>
  );
}
createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
);
