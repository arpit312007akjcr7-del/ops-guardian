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
          fill="#b372ff"
          d="M15 1 29 6 27 17 21 12 22 10 15 8 8 10 7 18 15 26 21 20 14 20 17 15 28 15 27 22 15 33 2 21 1 6Z"
        />
        <path fill="#7a22ff" d="M1 6 8 10 7 18 15 26 15 33 2 21Z" />
      </svg>
      OpsGuardian
    </strong>
  );
}

function Sky() {
  const [show, enable] = useState(false),
    [playing, ready] = useState(false);
  useEffect(() => {
    const media = matchMedia(
      "(min-width:900px) and (orientation:landscape) and (prefers-reduced-motion:no-preference)",
    );
    const sync = () => {
      enable(media.matches);
      ready(false);
    };
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  const stars = useRef();
  useEffect(() => {
    const canvas = stars.current;
    function draw() {
      let w = (canvas.width = canvas.clientWidth * 2),
        h = (canvas.height = canvas.clientHeight * 2),
        c = canvas.getContext("2d"),
        seed = 79;
      const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let n = 0; n < 5200; n++) {
        let x = rand() - 0.5,
          y = 0.41 - x * x * 3.15 + (rand() - 0.37) * rand() * 0.29;
        if (n % 6 === 0) y = rand();
        c.fillStyle = "rgba(202,147,255," + rand() * 0.73 + ")";
        let size = rand() * 2.6;
        c.fillRect((x + 0.5) * w, y * h, size, size);
      }
    }
    draw();
    window.addEventListener("resize", draw);
    return () => window.removeEventListener("resize", draw);
  }, []);
  return (
    <div className={playing ? "sky playing" : "sky"} aria-hidden="true">
      {show && (
        <video
          muted
          loop
          autoPlay
          playsInline
          disablePictureInPicture
          onPlaying={() => ready(true)}
          onError={() => ready(false)}
          src="https://d2ol7oe51mr4n9.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/e859f229-8ebd-43fb-a5a0-58006ba75327.mp4"
        />
      )}
      <canvas ref={stars} />
      <svg viewBox="0 0 1440 500" preserveAspectRatio="none">
        <defs>
          <linearGradient id="arc">
            <stop stopColor="#6100fa" stopOpacity="0" />
            <stop offset=".26" stopColor="#a13bff" />
            <stop offset=".5" stopColor="white" />
            <stop offset=".74" stopColor="#a13bff" />
            <stop offset="1" stopColor="#6100fa" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g fill="none" stroke="url(#arc)">
          {[76, 32, 14, 6, 3].map((width, i) => (
            <path
              key={width}
              d="M125 -65 Q720 467 1315 -65"
              strokeWidth={width}
              style={{ filter: "blur(" + [42, 21, 8, 3, 0][i] + "px)" }}
            />
          ))}
        </g>
      </svg>
    </div>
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
                <stop stopColor="#9c43fa" stopOpacity=".6" />
                <stop offset="1" stopColor="#8c35eb" stopOpacity="0" />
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
              stroke="#b560ff"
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

export default function Landing({ api, enter }) {
  const [menu, showMenu] = useState(false);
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
      <Sky />
      <header>
        <a href="#home">
          <Brand />
        </a>
        <button
          className="mobile bare"
          aria-expanded={menu}
          aria-label="Toggle navigation"
          onClick={() => showMenu(!menu)}
        >
          ☰
        </button>
        <div
          className={menu ? "menu visibleMenu" : "menu"}
          onClick={() => showMenu(false)}
        >
          <a href="#home">Home</a>
          <a href="#preview">Dashboard</a>
          <a href="#features">Features</a>
          <a href="#faq">FAQ</a>
        </div>
        <button className="sign" onClick={() => open("login")}>
          Sign in
        </button>
      </header>
      <div className="hero">
        <h1>
          <i>
            <b>
              <span>OpsGuardian</span> <u>keeps</u>
            </b>
          </i>
          <i>
            <b>
              <s>keeps </s>your team <strong>in control.</strong>
            </b>
          </i>
        </h1>
        <p>
          Review invoices, investigate incidents and approve risky actions
          <br className="wide" /> in one shared workspace.
        </p>
        <button onClick={() => open("login")}>
          Get started{" "}
          <svg
            aria-hidden="true"
            style={{ display: "inline", marginLeft: 6 }}
            width="12"
            height="12"
            viewBox="0 0 12 12"
          >
            <path
              d="M1 11L11 1M2 1H11V10"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            />
          </svg>
        </button>
        <a className="secondary" href="#features">
          Learn more
        </a>
      </div>
      <Preview />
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
      <div id="faq">
        <h2>Frequently asked questions</h2>
        <details>
          <summary>How do I use my own email?</summary>Choose Create account
          below Sign in. A workspace admin verifies access first. You can then
          set your name, email and a unique password.
        </details>
        <details>
          <summary>Can I use real invoices?</summary>Use fictional data only.
          This is a shared simulation. Payments and infrastructure changes are
          simulated.
        </details>
        <details>
          <summary>Who can approve a run?</summary>Approvers review medium-risk
          actions. Admins can also review high-risk actions. You cannot approve
          your own run.
        </details>
      </div>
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
                defaultValue={mode === "ready" ? email : ""}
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
