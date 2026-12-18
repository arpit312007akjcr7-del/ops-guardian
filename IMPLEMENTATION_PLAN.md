# OpsGuardian implementation plan

## Assumptions
Use Python 3.12 and an isolated PostgreSQL database for local verification. The deployment target is a fresh Supabase project. No cloud resources are changed. All payments and remediations are simulated. Local configuration files ship with safe defaults and blank private values. Gemini and GitHub are deferred until their first use.

## Repository layout
- backend/app/ — main.py, config.py, auth/, db/, policy/, tools/, agents/, services/, routes/, security/
- backend/ — migrations/, seed/, tests/, requirements.txt, .env and .env.example
- frontend/ — .env and .env.example, then src/ and vercel.json
- Root — .gitignore, README.md, DEMO.md and later render.yaml

## Delivery order
1. Scaffold and pin dependencies. Verify migrations, private tables, fixtures, authentication, role restrictions and health.
2. Validate tool inputs and results, test offline fallbacks and deterministic policy thresholds.
3. Check current Google ADK documentation against the installed version. Build both pipelines, test approval enforcement, halts, retries and limits.
4. Implement audit chaining and verification, undo, streaming and remaining API routes. Test replay and concurrent writes.
5. Build React desks and role-specific controls. Exercise the live timeline and approvals.
6. Add injection detection and multimodal review. Run adversarial fixtures and polish error handling.
7. Prepare deployment files, documentation, walkthrough and submission checklist.

Run tests and start the service at each checkpoint, then wait for “continue”.
