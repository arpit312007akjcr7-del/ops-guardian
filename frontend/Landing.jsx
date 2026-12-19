import { profiles, demoPass } from "./demo";
import access from "./access.html?raw";
import {
  LayoutDashboard,
  Wallet,
  Activity,
  ClipboardCheck,
  ScrollText,
} from "lucide-react";
import React, { useState, useRef, useEffect } from "react";

export function Brand() {
  return (
    <strong className="brand">
      <svg
        width="30"
        height="34"
        viewBox="0 0 30 34"
        fill="none"
        aria-hidden="true"
      >
        <path
          fill="#ff8a73"
          d="M15 1 29 6 27 17 21 12 22 10 15 8 8 10 7 18 15 26 21 20 14 20 17 15 28 15 27 22 15 33 2 21 1 6Z"
        />
        <path fill="#f0605a" d="M1 6 8 10 7 18 15 26 15 33 2 21Z" />
      </svg>
      OpsGuardian
    </strong>
  );
}

function Preview() {
  return (
    <div className="preview" id="preview">
      <div className="bar">
        <Brand />
        <span>Dashboard</span>
        <small>Sample workspace</small>
        <i>AK</i>
      </div>
      <div className="pbody">
        <aside>
          <b>
            <LayoutDashboard
              size={15}
              style={{ display: "inline", marginRight: 9 }}
            />
            Overview
          </b>
          <p>
            <Wallet size={15} style={{ display: "inline", marginRight: 9 }} />
            Finance desk
          </p>
          <p>
            <Activity size={15} style={{ display: "inline", marginRight: 9 }} />
            Incident desk
          </p>
          <p>
            <ClipboardCheck
              size={15}
              style={{ display: "inline", marginRight: 9 }}
            />
            Approvals
          </p>
          <p>
            <ScrollText
              size={15}
              style={{ display: "inline", marginRight: 9 }}
            />
            Audit log
          </p>
        </aside>
        <div className="graph">
          <div className="metrics">
            {[
              ["Total runs", "1,284"],
              ["Completed", "1,236"],
              ["In review", "48"],
            ].map(([k, v]) => (
              <div key={k}>
                <small>{k}</small>
                <strong>{v}</strong>
              </div>
            ))}
          </div>
          <b>Run activity</b>
          <small style={{ float: "right" }}>Last 7 days</small>
          <svg width="100%" viewBox="0 0 500 155">
            <defs>
              <linearGradient id="shade" x2="0" y2="1">
                <stop stopColor="#fa6d52" stopOpacity=".6" />
                <stop offset="1" stopColor="#eb664e" stopOpacity="0" />
              </linearGradient>
            </defs>
            {[30, 65, 100, 135].map((y) => (
              <path key={y} d={"M0 " + y + "h500"} stroke="#ffffff13" />
            ))}
            <path
              d="M0 125 C45 126 54 72 91 90 S142 139 194 85 S251 34 289 68 S346 84 388 38 S456 56 500 15 V155 H0"
              fill="url(#shade)"
            />
            <path
              d="M0 125 C45 126 54 72 91 90 S142 139 194 85 S251 34 289 68 S346 84 388 38 S456 56 500 15"
              fill="none"
              stroke="#ff7960"
              strokeWidth="3"
            />
          </svg>
        </div>
        <div className="feed">
          <b>Recent activity</b>
          {[
            ["Invoice validated", "Finance", "Low"],
            ["Restart requested", "Incident", "Medium"],
            ["Duplicate flagged", "Finance", "High"],
          ].map(([a, b, c]) => (
            <p key={a}>
              {a}
              <br />
              <small>{b}</small>
              <small className={c.toUpperCase()} style={{ float: "right" }}>
                {c}
              </small>
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}

export function NewUser({ create, busy }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        create(Object.fromEntries(new FormData(e.currentTarget)));
      }}
    >
      <label>
        Full name
        <input
          name="name"
          autoComplete="name"
          required
          maxLength={100}
          pattern=".*\S.*"
        />
      </label>
      <label>
        Email address
        <input type="email" name="email" required autoComplete="email" />
      </label>
      <label>
        New password
        <input
          type="password"
          name="password"
          placeholder="At least 12 characters"
          minLength={12}
          required
          autoComplete="new-password"
        />
      </label>
      <label>
        Access level
        <select name="role">
          <option value="requester">Requester · submit runs</option>
          <option value="approver">Approver · review requests</option>
          <option value="admin">Admin · full workspace access</option>
        </select>
      </label>
      <button disabled={busy}>Create account</button>
    </form>
  );
}

export default function Landing({ api, enter, explore }) {
  const frame = useRef(),
    information = useRef();
  const [view, setView] = useState("");
  useEffect(() => {
    function launch(action, email = "") {
      if (["preview", "features", "faq", "demo"].includes(action)) {
        setView(action);
        information.current.showModal();
      } else if (["login", "verify"].includes(action)) {
        save(action === "login" ? email : "");
        open(action);
      }
    }
    function receive(e) {
      if (
        e.origin === location.origin &&
        e.source === frame.current?.contentWindow &&
        typeof e.data?.email === "string"
      )
        launch(e.data.action, e.data.email);
    }
    window.addEventListener("message", receive);
    launch(location.hash.slice(1));
    return () => window.removeEventListener("message", receive);
  }, []);
  const modal = useRef(),
    token = useRef(null);
  const [mode, set] = useState("login"),
    [error, err] = useState(""),
    [busy, wait] = useState(false),
    [email, save] = useState("");
  function open(m) {
    err("");
    token.current = null;
    set(m);
    modal.current.showModal();
  }
  async function submit(v) {
    wait(true);
    err("");
    try {
      if (mode === "create") {
        await api.post("/auth/register", v, {
          headers: { Authorization: token.current },
        });
        token.current = null;
        save(v.email);
        set("ready");
        return;
      }
      const address = v.email.trim().toLowerCase();
      if (address.endsWith("@demo.invalid")) {
        if (mode === "verify")
          throw Error("Demo profiles cannot create workspace accounts.");
        const profile = profiles.find((p) => p.email === address);
        if (!profile || v.password !== demoPass)
          throw Error("Check the demo email and password or select Try demo.");
        explore(profile);
        return;
      }
      const auth =
        "Bearer " + (await api.post("/auth/login", v)).data.access_token;
      const user = (
        await api.get("/auth/me", { headers: { Authorization: auth } })
      ).data;
      if (mode === "verify") {
        if (user.role !== "admin")
          throw Error("Only a workspace admin can add accounts.");
        token.current = auth;
        set("create");
      } else enter(auth, user);
    } catch (e) {
      let d = e.response?.data?.detail;
      err(
        Array.isArray(d)
          ? d.map((x) => x.msg).join(" ")
          : typeof d === "string"
            ? d
            : e.message,
      );
    } finally {
      wait(false);
    }
  }
  return (
    <div className="landing" id="home">
      <iframe
        ref={frame}
        title="OpsGuardian workspace access"
        srcDoc={access}
      />
      <dialog
        className={view === "demo" ? "demoPicker" : "information"}
        ref={information}
        aria-label={
          view === "demo"
            ? "Try a demo role"
            : view === "faq"
              ? "Frequently asked questions"
              : view === "features"
                ? "Features"
                : "Dashboard preview"
        }
      >
        <button
          className="close"
          aria-label="Close"
          onClick={() => information.current.close()}
        >
          ×
        </button>
        {view === "demo" && (
          <>
            <Brand />
            <h2>Choose a demo role</h2>
            <p>
              Explore sample runs in this tab. Switch roles as you go.
              Refreshing or leaving the demo resets your changes.
            </p>
            {profiles.map((p, i) => (
              <button
                key={p.id}
                className="bare demoChoice"
                onClick={() => explore(p)}
              >
                <b>{p.name.slice(5)} ↗</b>
                <small>
                  {
                    [
                      "Start a payment or investigate an incident.",
                      "Review payments above the automatic limit.",
                      "Review flagged vendors and inspect the audit log.",
                    ][i]
                  }
                </small>
              </button>
            ))}
          </>
        )}
        {view === "preview" && <Preview />}
        {view === "features" && (
          <div id="features">
            <h2>One workspace. Two desks.</h2>
            <div className="gridbox">
              {[
                [
                  "Finance desk",
                  "Check vendors, budgets and duplicate invoices before scheduling a simulated payment.",
                ],
                [
                  "Incident desk",
                  "Trace alerts through service logs and recent changes. Review a proposed fix before it runs.",
                ],
                [
                  "Approval queue",
                  "See why an action was flagged. Approve, edit or reject it with an audit trail.",
                ],
              ].map(([title, desc], i) => (
                <section key={title}>
                  <small>0{i + 1}</small>
                  <h3>{title}</h3>
                  {desc}
                </section>
              ))}
            </div>
          </div>
        )}
        {view === "faq" && (
          <div id="faq">
            <h2>Frequently asked questions</h2>
            <details>
              <summary>Can I try OpsGuardian without an account?</summary>Yes.
              Select Try demo under Explore and choose a role. The demo uses
              fictional records in your browser and never connects to the shared
              workspace.
            </details>
            <details>
              <summary>How can I test an approval?</summary>As Requester, open
              Finance desk and select INV-1043 for ₹1,50,000. Select Preview
              plan, then Save and start. Switch the demo role to Approver to
              review the request.
            </details>
            <details>
              <summary>Why would a ₹30,000 payment need an admin?</summary>In
              the demo, invoice INV-1056 belongs to a flagged vendor. Vendor
              risk overrides the ₹85,000 automatic limit. Switch to Admin to
              review the reason.
            </details>
            <details>
              <summary>What happens in the Incident desk?</summary>Try payment
              ID 2 to investigate a duplicate payout. The demo shows sample
              service logs and pauses for admin review before simulating a
              rollback or voiding the payment.
            </details>
            <details>
              <summary>Where can I see who approved a request?</summary>Switch
              to Admin, open Audit log and filter by approve or reject. Expand
              the decision to see the role and comment. Chain verification and
              export are available in the signed-in workspace.
            </details>
            <details>
              <summary>How do I reset the demo?</summary>Refresh the page or
              select Exit demo. Switching roles keeps your changes in this tab.
              Other visitors cannot see them.
            </details>
            <details>
              <summary>Can a demo admin create accounts?</summary>No. Demo roles
              can only use sample records. Account creation, policy changes and
              uploads require a workspace login with the appropriate
              permissions.
            </details>
            <details>
              <summary>How do I use my own email?</summary>Choose Create account
              below Sign in. A workspace admin verifies access first. You can
              then set your name, email and a unique password.
            </details>
            <details>
              <summary>Can I use real invoices?</summary>Use fictional data
              only. This is a shared simulation. Payments and infrastructure
              changes are simulated.
            </details>
            <details>
              <summary>Who can approve a run?</summary>Approvers review
              medium-risk actions. Admins can also review high-risk actions. You
              cannot approve your own run.
            </details>
          </div>
        )}
      </dialog>
      <dialog
        ref={modal}
        aria-labelledby="title"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        onClose={() => {
          token.current = null;
          set("login");
          save("");
          err("");
          modal.current.querySelector("form")?.reset();
        }}
      >
        <button
          aria-label="Close"
          className="close"
          disabled={busy}
          onClick={() => modal.current.close()}
        >
          ×
        </button>
        <Brand />
        <h2 id="title">
          {
            {
              login: "Welcome back",
              verify: "Verify admin access",
              create: "Create an account",
              ready: "Account created",
            }[mode]
          }
        </h2>
        <p>
          {
            {
              login: "Sign in to your workspace.",
              verify:
                "A workspace admin must sign in before a new account can be added.",
              create: "Use your own email and a unique password.",
              ready: "Sign in with your new password.",
            }[mode]
          }
        </p>
        {mode === "create" ? (
          <NewUser create={submit} busy={busy} />
        ) : (
          <form
            key={mode}
            onSubmit={(e) => {
              e.preventDefault();
              submit(Object.fromEntries(new FormData(e.currentTarget)));
            }}
          >
            <label>
              Email address
              <input
                key={email}
                name="email"
                type="email"
                autoComplete="username"
                defaultValue={mode === "ready" || mode === "login" ? email : ""}
                required
              />
            </label>
            <label>
              Password
              <input
                name="password"
                type="password"
                autoComplete="current-password"
                required
              />
            </label>
            <button disabled={busy}>
              {mode === "verify" ? "Verify admin" : "Sign in"} →
            </button>
          </form>
        )}
        {busy && (
          <small>
            Connecting… The free server may take a minute to wake up.
          </small>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {mode === "login" && (
          <button
            className="switch"
            disabled={busy}
            onClick={() => {
              modal.current.close();
              setView("demo");
              information.current.showModal();
            }}
          >
            Try demo without signing in
          </button>
        )}
        <button
          disabled={busy}
          className="switch"
          onClick={() => open(mode === "login" ? "verify" : "login")}
        >
          {mode === "login" ? "Create account" : "Back to sign in"}
        </button>
      </dialog>
    </div>
  );
}
