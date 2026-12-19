# OpsGuardian | Full-stack demo

## Try OpsGuardian

[Choose a demo role](https://opsguardian-hazel.vercel.app/#demo) or use [Sign in](https://opsguardian-hazel.vercel.app/#login) with a public demo profile.

| Role | Email | Demo password |
| --- | --- | --- |
| Requester | `requester@demo.invalid` | `Explore-Ops-2026!` |
| Approver | `approver@demo.invalid` | `Explore-Ops-2026!` |
| Admin | `admin@demo.invalid` | `Explore-Ops-2026!` |

**Create a personal account.** Select **Create account** on the home page. A workspace administrator must enter their own credentials and select **Verify admin**. After verification, enter your name, email and a unique password of at least 12 characters, choose the agreed access level and select **Create account**. Sign in with your new email and password. Public demo profiles cannot verify or create accounts.

**Try an approval.** As Requester, open Finance desk, select INV-1043 and choose **Preview plan** → **Save and start**. Switch the demo role to Approver in the same tab to review it. Switch to Admin to inspect the audit log or review the flagged INV-1056 sample.

The demo runs in memory in your browser. Each run uses independent sample data. Refreshing or exiting resets the session. The shared workspace, real accounts, uploads, policy controls and audit verification are separate. [Read the FAQ](https://opsguardian-hazel.vercel.app/#faq).

## Local installation

Start the backend below, then launch the frontend in a second terminal. Leave the optional API keys blank for fixture mode.

## Start on Windows

1. Install Python 3.12 if needed. Extract the ZIP, open OpsGuardian, then open the backend folder. Click the File Explorer address bar, type powershell and press Enter.
2. Run these commands one line at a time. They use the virtual environment directly, so you can leave the PowerShell execution policy alone.

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe setup_local.py
notepad .env
```

3. The setup script fills an empty JWT_SECRET once. In the editor, set DATABASE_URL to your Supabase **Session pooler** URI from the project's Connect panel. Use port 5432, change the prefix to postgresql+asyncpg:// and replace the password placeholder with the URL-encoded database password. Use the exact host and username from your project. Save and close the file. Use postgresql+asyncpg://postgres.PROJECT_REF:ENCODED_PASSWORD@POOLER_HOST:5432/postgres. Never paste private values into a public issue or commit them.
4. Run these commands in the same window.

```powershell
.\.venv\Scripts\python.exe migrate.py
.\.venv\Scripts\python.exe -m seed
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

5. Visit [health](http://localhost:8000/health) and [interactive API](http://localhost:8000/docs). Follow DEMO.md. Press Ctrl+C to stop. For later starts, run just the Uvicorn command.

On macOS or Linux use python3.12 for the first command and .venv/bin/python for subsequent commands.

## Environment and safety

- Copy each .env.example to .env for local use. The PowerShell commands do this for a fresh clone. Git ignores local settings. Only VITE_API_URL belongs on the frontend.
- DATABASE_URL and JWT_SECRET are required. The server checks configuration on import. GOOGLE_API_KEY and GITHUB_TOKEN are optional for seeded workflows. Model names are provisional defaults from the brief.
- Use a separate disposable database for the demo. The seed skips populated users or vendors and refuses production mode. Tests expect the original fixtures. Never expose these known accounts on a public deployment.
- All application tables and migration history have row-level security with no public policies. Connect using the database owner for migrations and this demo. Public REST clients receive no policy granting access. Audit mutations are blocked by a trigger. Workflow audit records include a hash chain.
- The migration runner checks file hashes. Add new migrations instead of editing applied SQL. A database connection failure or missing users table returns HTTP 503 from /health.
- No hosted services are provisioned. The virtual environment is machine-specific and recreated with the commands above.

## Start the frontend

Open a second PowerShell window in frontend. Install Node.js 22.12 or newer first. Run each command separately.

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm.cmd ci
npm.cmd run dev
```

Open http://localhost:5173 and use the private local requester credentials defined in the [seed script](backend/seed/__main__.py). Use a separate private window for admin approval. Keep both terminals open. The UI keeps its token in memory so refresh requires login. Use npm.cmd run build to generate dist.

## Architecture

Duplicate payouts can span finance and engineering. OpsGuardian links both workflows to a shared server-side decision and simulated ledger.

```mermaid
flowchart TD
 UI[React desks] --> API[FastAPI and JWT]
 API --> P[Optional ADK planning]
 P --> R[Editable plan]
 API --> R
 R --> G[Python policy]
 G -->|Low| T[Simulated tools]
 G -->|Medium or high| Q[Human review]
 Q --> G
 T --> DB[PostgreSQL and audit]
```

| Risk | Demo rule | Permission |
|---|---|---|
| Low | Ordinary reads or clean payments up to ₹85,000 | Automatic |
| Medium | Up to ₹8,50,000 above low threshold, conversion or restart | Approver or admin |
| High | Larger amounts, duplicates, injection, rollback, void or bank edits | Admin |

## Security & Safety

The requester cannot approve their own run. The server rechecks policy and consumes an approval bound to the run, tool and arguments. Simulations only write database rows. Stop applies between operations. Untrusted text is screened for suspicious phrases and invisible characters. Use fictitious data only. Enabling Gemini sends goal and extraction data to Google. Use a repository-scoped read-only GitHub token if needed.

## Deploy a private preview

1. Create a fresh Supabase project. Configure the session pooler URL in backend/.env, apply migrations and seed locally against that database. Replace all demo password hashes with unique bcrypt hashes before exposing any endpoint. Keep the preview private.
2. Push the extracted project to a private Git repository after verifying git status excludes both local environment files. On Render create a Blueprint from render.yaml. Enter the database URL, a unique JWT secret and the exact Vercel HTTPS origin for both frontend settings. Optional tokens can stay unset. Run python migrate.py manually for later schema changes before starting the updated service.
3. Import the repository on Vercel. Choose frontend as root, Vite as framework and dist as output. Set VITE_API_URL to the Render HTTPS origin with no trailing slash. Deploy and confirm the actual Vercel URL matches both Render origins. Redeploy after changes. Open /health before the demo to allow for a sleeping service.
4. Test sign-in, role restrictions and the audit check. Never use this prototype to authorize real money or production infrastructure.

## Implementation limits

The offline goal box labels a preset plan for the selected record. With a Gemini key, ADK provides extraction and advisory planning with an incident review loop. The Python executor handles steps and resumes from database state. ADK does not autonomously execute the business tools or resume its original conversation after approval. Reviewer output is advisory. Step names are assigned by the executor. The timeline streams database snapshots. Processes interrupted during execution need manual review. The scanner is heuristic and cannot guarantee detection in documents. The default budget is Engineering. Seeded Git evidence is fictional. Rates use approximate fallback values. No external integrations or cloud deployment were verified.

## Indian rupees

Budgets, simulated payments and approval limits use INR. The demo uses illustrative round values, not exchange-rate quotations. INV-1042 is ₹45,000 and INV-1047 is ₹85,000. Source invoices retain their original amounts. Foreign amounts are converted to rupees before approval and rounded to the nearest paise. Estimated rates require administrator review. Existing installations with custom data need a reviewed migration instead of the sample reset in 002.
