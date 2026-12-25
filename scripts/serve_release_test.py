"""Exercise the built app on an ephemeral loopback port and a disposable database."""
import os
from pathlib import Path
import socket
import subprocess
import sys
from tempfile import TemporaryDirectory
from threading import Thread
import time

import uvicorn


def main():
    root = Path(__file__).resolve().parents[1]
    if not (root / "dist/index.html").is_file():
        raise SystemExit("Build the frontend before running the release test")
    sys.path.insert(0, str(root))
    with TemporaryDirectory(prefix="wes-release-") as tmp, socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        origin = f"http://127.0.0.1:{sock.getsockname()[1]}"
        os.environ.update(
            ENVIRONMENT="production",
            DATABASE_URL="sqlite:///" + (Path(tmp) / "release.db").as_posix(),
            GEMINI_ENABLED="false", GEMINI_API_KEY="", GEMINI_API_KEYS="",
            OWNER_DASHBOARD_TOKEN="", ALLOWED_ORIGINS=origin, WES_RELEASE_URL=origin,
        )
        from backend.app.main import app
        from backend.app.models.database import engine
        server = uvicorn.Server(uvicorn.Config(app, access_log=False, timeout_graceful_shutdown=5))
        worker = Thread(target=server.run, kwargs={"sockets": [sock]}, daemon=True)
        worker.start()
        try:
            deadline = time.monotonic() + 30
            while not server.started:
                if not worker.is_alive() or time.monotonic() > deadline:
                    raise SystemExit("Release server failed to start")
                time.sleep(0.05)
            command = ["node", "node_modules/@playwright/test/cli.js", "test",
                       "-c", "playwright.release.config.js", *sys.argv[1:]]
            return subprocess.run(command, cwd=root).returncode
        finally:
            server.should_exit = True
            worker.join(timeout=10)
            engine.dispose()


if __name__ == "__main__":
    sys.exit(main())
