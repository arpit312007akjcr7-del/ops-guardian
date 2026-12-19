import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  LayoutDashboard,
  Wallet,
  Activity,
  ClipboardCheck,
  ScrollText,
  SlidersHorizontal,
  Users,
  LogOut,
  Menu,
  X,
  ChevronRight,
  RefreshCw,
  FlaskConical,
  Plus,
  Search,
  CircleCheck,
  Clock3,
  OctagonPause,
  CircleX,
  ShieldCheck,
  ArrowUpRight,
  CalendarDays,
} from "lucide-react";
import { Brand } from "./Landing";
import "@fontsource-variable/space-grotesk/index.css";
import "@fontsource-variable/inter/index.css";
import "./workspace.css";

const icons = {
  "/": LayoutDashboard,
  "/finance": Wallet,
  "/incident": Activity,
  "/approvals/pending": ClipboardCheck,
  "/audit": ScrollText,
  "/policy": SlidersHorizontal,
  "/accounts": Users,
};
const statuses = [
  ["completed", "Completed", CircleCheck, "#48dfb2"],
  ["awaiting_approval", "Awaiting approval", Clock3, "#ffbf61"],
  ["halted", "Halted", OctagonPause, "#ffa392"],
  ["failed", "Failed", CircleX, "#ff7897"],
];
export function Workspace({
  user,
  pages,
  path,
  logout,
  refresh,
  busy,
  children,
}) {
  const [open, toggle] = useState(false);
  return (
    <div
      className="work"
      onKeyDown={(e) => {
        if (e.key === "Escape") toggle(false);
      }}
    >
      {open && (
        <button
          className="veil"
          aria-label="Dismiss menu"
          onClick={() => toggle(false)}
        />
      )}
      <nav className={open ? "side shown" : "side"}>
        <div className="logo">
          <Brand />
          <button
            className="mobile bare"
            aria-label="Close menu"
            onClick={() => toggle(false)}
          >
            <X />
          </button>
        </div>
        {Object.entries(pages).map(([url, title]) => {
          const Icon = icons[url];
          return (
            <React.Fragment key={url}>
              {(url === "/" || url === "/audit") && (
                <div className="caption">
                  {url === "/" ? "Workspace" : "Management"}
                </div>
              )}
              <Link
                to={url}
                onClick={() => toggle(false)}
                aria-current={path === url ? "page" : undefined}
              >
                <Icon />
                {title}
              </Link>
            </React.Fragment>
          );
        })}
        <div className="profile">
          <span className="initials">
            {user.name
              .trim()
              .split(/\s+/)
              .slice(0, 2)
              .map((x) => x[0])
              .join("")
              .toUpperCase()}
          </span>
          <div>
            <strong>{user.name}</strong>
            <small>{user.role}</small>
          </div>
          <button
            title="Sign out"
            aria-label="Sign out"
            className="bare"
            onClick={logout}
          >
            <LogOut />
          </button>
        </div>
      </nav>
      <div className="desk">
        <div className="trail">
          <button
            className="mobile bare"
            onClick={() => toggle(true)}
            aria-label="Open menu"
          >
            <Menu />
          </button>
          <Link to="/">Workspace</Link>
          <ChevronRight size={15} />
          <b>{pages[path] || "Run details"}</b>
          <span className="sim">
            <FlaskConical size={14} /> Simulation
          </span>
        </div>
        <main>
          {!path.startsWith("/runs/") && (
            <div className="heading">
              <h1>{pages[path] || "Run #" + path.split("/").pop()}</h1>
              {path === "/" && (
                <div className="tools">
                  <button
                    aria-label="Refresh dashboard"
                    title="Refresh dashboard"
                    disabled={busy}
                    className="square"
                    onClick={refresh}
                  >
                    <RefreshCw size={17} />
                  </button>
                  <Link className="outlineBtn" to="/incident">
                    <Activity size={17} />
                    New incident
                  </Link>
                  <Link className="solidBtn" to="/finance">
                    <Plus size={18} />
                    New run
                  </Link>
                </div>
              )}
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
function History({ runs }) {
  const [days, set] = useState(7);
  const daily = Array.from({ length: days }, (_, i) => {
    let date = new Date();
    date.setDate(date.getDate() - days + i + 1);
    return {
      date: date.toDateString(),
      label: date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      runs: 0,
    };
  });
  for (const run of runs) {
    const point = daily.find(
      (d) => d.date === new Date(run.created_at).toDateString(),
    );
    if (point) point.runs++;
  }
  const total = daily.reduce((sum, p) => sum + p.runs, 0);
  return (
    <div className="panel history">
      <div className="row">
        <h2>Run activity</h2>
        <label className="period">
          <CalendarDays size={15} />
          <select
            aria-label="Activity period"
            value={days}
            onChange={(e) => set(+e.target.value)}
          >
            {[7, 14, 30, 90].map((d) => (
              <option key={d} value={d}>
                Last {d} days
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="countline">
        <em />
        {total} {total === 1 ? "run" : "runs"} started
      </div>
      {total ? (
        <ResponsiveContainer width="100%" height={183}>
          <AreaChart
            data={daily}
            margin={{ top: 13, right: 20, left: 0, bottom: 0 }}
          >
            <defs>
              <linearGradient id="violet" x1="0" y1="0" x2="0" y2="1">
                <stop stopColor="#ff6f54" stopOpacity=".52" />
                <stop offset="100%" stopColor="#ff6f54" stopOpacity=".015" />
              </linearGradient>
            </defs>
            <CartesianGrid
              vertical={false}
              stroke="#36302f"
              strokeDasharray="4 5"
            />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={9}
              minTickGap={20}
              stroke="#a0a0a0"
              fontSize={11}
            />
            <YAxis
              width={30}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
              stroke="#a0a0a0"
              fontSize={11}
              domain={[0, (max) => Math.max(max, 3)]}
            />
            <Tooltip
              contentStyle={{
                background: "#211c1b",
                border: "1px solid #513a36",
                borderRadius: 12,
              }}
              itemStyle={{ color: "#ffb7aa" }}
            />
            <Area
              type="monotone"
              dataKey="runs"
              name="Runs"
              stroke="#ff8e79"
              strokeWidth={3}
              fill="url(#violet)"
              isAnimationActive={false}
              dot={
                days === 7
                  ? { r: 3, fill: "#ff9885", stroke: "#4a1d15" }
                  : false
              }
            />
          </AreaChart>
        </ResponsiveContainer>
      ) : (
        <div className="quiet">No runs started during this period.</div>
      )}
    </div>
  );
}
function Completion({ runs }) {
  const done = runs.filter((x) => x.status === "completed").length;
  const percent = runs.length ? Math.round((100 * done) / runs.length) : 0;
  return (
    <div className="panel completion">
      <div className="row">
        <h2>Completion rate</h2>
        <ShieldCheck color="#ffaa9a" size={21} />
      </div>
      <div className="finishDial">
        <svg viewBox="0 0 160 160" aria-hidden="true">
          <defs>
            <linearGradient id="arcDone" x1="0" y1="0" x2="1" y2="1">
              <stop stopColor="#ffbbae" />
              <stop offset=".48" stopColor="#ff816a" />
              <stop offset="1" stopColor="#f56a51" />
            </linearGradient>
          </defs>
          <circle
            cx="80"
            cy="80"
            r="68"
            fill="none"
            stroke="#37302f"
            strokeWidth="13"
          />
          <circle
            cx="80"
            cy="80"
            r="68"
            fill="none"
            stroke="url(#arcDone)"
            strokeWidth="13"
            pathLength="100"
            strokeDasharray={percent + " 100"}
            strokeLinecap={percent ? "round" : "butt"}
            transform="rotate(-90 80 80)"
          />
        </svg>
        <div>
          <strong>{runs.length ? percent + "%" : "—"}</strong>
          <small>Completed</small>
        </div>
      </div>
      <p>
        {done} of {runs.length} total runs
      </p>
    </div>
  );
}
export function Dashboard({ data }) {
  const { runs, chart } = data;
  const [filter, F] = useState(""),
    [search, Q] = useState(""),
    [limit, L] = useState(6);
  const found = runs.filter(
    (x) =>
      (!filter || x.status === filter) &&
      [x.goal, x.kind, "#" + x.id]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  const total = chart.reduce((sum, r) => sum + r.steps, 0);
  return (
    <div className="overview">
      <div className="stats">
        {statuses.map(([id, label, Icon, color]) => (
          <button
            key={id}
            style={{ "--tone": color }}
            aria-pressed={filter === id}
            onClick={() => {
              F(filter === id ? "" : id);
              L(6);
            }}
          >
            <span className="glyph">
              <Icon />
            </span>
            <span>
              {label}
              <strong>{runs.filter((x) => x.status === id).length}</strong>
            </span>
          </button>
        ))}
      </div>
      <div className="graphs">
        <History runs={runs} />
        <Completion runs={runs} />
      </div>
      <div className="panel records">
        <div className="row">
          <h2>Recent runs</h2>
          <label className="finder">
            <Search size={16} />
            <input
              placeholder="Search runs"
              aria-label="Search runs"
              type="search"
              value={search}
              onChange={(e) => {
                Q(e.target.value);
                L(6);
              }}
            />
          </label>
        </div>
        {filter && (
          <button className="clear" onClick={() => F("")}>
            {filter.replaceAll("_", " ")} <X size={14} />
          </button>
        )}
        <div className="runRow cols">
          <span>Run</span>
          <span>Desk</span>
          <span>Status</span>
          <span>Started</span>
        </div>
        {found.slice(0, limit).map((x) => {
          const Icon = x.kind === "finance" ? Wallet : Activity;
          return (
            <Link className="runRow" key={x.id} to={"/runs/" + x.id}>
              <div className="goal">
                <Icon size={18} />
                <div>
                  <b title={x.goal}>{x.goal}</b>
                  <small>
                    #{x.id} · {x.kind}
                  </small>
                </div>
              </div>
              <span>{x.kind}</span>
              <span
                className="pill"
                style={{
                  "--tone":
                    statuses.find((s) => s[0] === x.status)?.[3] || "#95bcff",
                }}
              >
                <em />
                {x.status.replaceAll("_", " ")}
              </span>
              <time>
                {new Date(x.created_at).toLocaleString(undefined, {
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </time>
              <ArrowUpRight size={16} />
            </Link>
          );
        })}
        {!found.length && (
          <p className="quiet">
            {runs.length
              ? "No matching runs. Try another search or status."
              : "Choose New run to get started."}
          </p>
        )}
        {found.length > limit && (
          <button className="clear" onClick={() => L(limit + 10)}>
            Show more
          </button>
        )}
      </div>
      <div className="panel risk">
        <div className="row">
          <h2>Step risk</h2>
          <small>Latest {Math.min(20, runs.length)} runs</small>
        </div>
        {total ? (
          chart.map(({ name, steps }, i) => (
            <div key={name} className="riskline">
              {name.toLowerCase()}
              <div>
                <div
                  style={{
                    background: ["#48dfb2", "#ffbf61", "#ff7897"][i],
                    width: (steps / total) * 100 + "%",
                  }}
                />
              </div>
              {steps}
            </div>
          ))
        ) : (
          <p>No risk scores yet. Steps appear here after a workflow runs.</p>
        )}
      </div>
    </div>
  );
}
