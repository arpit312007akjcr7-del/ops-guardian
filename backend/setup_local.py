"""Generate a local signing secret without printing or replacing an existing one."""
from pathlib import Path
import secrets

path = Path(__file__).with_name(".env")
if not path.exists():
    raise SystemExit("Extract backend/.env from the project ZIP first.")
lines = path.read_text(encoding="utf8").splitlines()
if "JWT_SECRET=" in lines:
    lines[lines.index("JWT_SECRET=")] += secrets.token_urlsafe(48)
    path.write_text("\n".join(lines)+"\n", encoding="utf8")
    print("Generated a private JWT secret in backend/.env")
else:
    print("No blank JWT_SECRET line found. File unchanged.")
