"""Run only on a newly seeded disposable database. Changes simulated ledger state."""

from app.main import app, settings
from fastapi.testclient import TestClient

assert settings.app_env == "test"
with TestClient(app) as c:

    def login(role):
        return {
            "Authorization": "Bearer "
            + c.post(
                "/auth/login",
                json={
                    "email": role + "@example.com",
                    "password": "Demo-" + role + "-2026!",
                },
            ).json()["access_token"]
        }

    req, admin = login("requester"), login("admin")

    def post(path, body=None, h=req):
        x = c.post(path, json=body, headers=h)
        assert x.is_success, x.text
        return x.json()

    def approve():
        p = c.get("/approvals/pending", headers=admin).json()[0]
        url = f"/approvals/{p['id']}/decide"
        assert c.post(url, json={"decision": "approve"}, headers=req).status_code == 403
        post(url, {"decision": "approve"}, admin)
        assert (
            c.post(url, json={"decision": "approve"}, headers=admin).status_code == 403
        )

    for invoice in [1, 10]:
        url = "/runs/" + str(post("/runs", {"goal": "Test", "invoice": invoice})["id"])
        post(url + "/start")
        row = c.get(url, headers=req).json()
        print(row["status"], row["final_summary"])
        if invoice == 10:
            assert row["status"] == "awaiting_approval" and row["injection_detected"]
            post(url + "/stop")
        else:
            assert row["status"] == "completed"
            post("/steps/" + str(row["steps"][-1]["id"]) + "/undo")
            approve()
            assert c.get(url, headers=req).json()["steps"][-3]["status"] == "undone"
    assert c.get("/audit/verify", headers=admin).json()["valid"]
    print("Smoke passed")
    url = "/runs/" + str(post("/incidents", {"goal": "Duplicate payouts"})["id"])
    post(url + "/start")
    for _ in range(3):
        row = c.get(url, headers=req).json()
        assert row["injection_detected"] and row["status"] == "awaiting_approval", row[
            "final_summary"
        ]
        approve()
    assert c.get(url, headers=req).json()["status"] == "completed"
    assert c.get("/audit/verify", headers=admin).json()["valid"]
    print("Incident passed")
