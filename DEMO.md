# Phase 1 walkthrough

1. Open http://localhost:8000/docs while the server is running.
2. Expand POST /auth/login, select **Try it out**, paste the JSON below and click **Execute**.

```json
{"email":"requester@example.com","password":"Demo-requester-2026!"}
```

3. Copy just the access_token value without quotes. Click **Authorize**, paste the token, authorize and close.
4. Execute GET /auth/me. Check the requester role. No password hash should appear.
5. Try POST /auth/register with the JSON below. Expect HTTP 403.

```json
{"name":"Demo User","email":"demo@example.com","password":"OnlyForDemo-2026!","role":"requester"}
```

6. Log out in the authorization dialog. Repeat login with the admin account from README.md, authorize the new token and retry registration. Expect 201, then 409 if repeated.

## Browser walkthrough on a fresh seed

1. Sign in as requester. Open Finance desk, select INV-1042 and type “Schedule Acme”. Preview, inspect the JSON plan and start. Expand each result. Request undo after completion.
2. In another browser window sign in as admin. Open Approvals, inspect the request and approve the void. Return to the dashboard and reopen the original run.
3. Select INV-1043 for EUR. Live conversion requires review. An offline estimate raises the request to admin. Reject with a comment to demonstrate a safe stop.
4. In Incident desk use payment 2 and the default alert. Inspect the commit and diff. The malicious log triggers admin review. Reopen Approvals after each decision for rollback and void.
5. Choose invoice 10 to see the injection warning. Stop before approval. Verify the hash chain in Audit log and export CSV.
6. With a configured model, upload a fictitious PDF or image, correct the extracted invoice JSON, save it and choose the new invoice.

## Submission draft

OpsGuardian demonstrates how finance and engineering teams can investigate duplicate payouts under shared controls. The demo pairs optional Gemini analysis with editable plans, role-separated approvals, a simulated ledger and a verifiable workflow history.

## Checks

Use python -m pytest -q on a fresh seed. For the destructive demo smoke test use a separate disposable database with APP_ENV=test and empty external keys, then run python smoke.py once. Recreate that database before repeating.
