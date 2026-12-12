from pathlib import Path
from fastapi.testclient import TestClient
from app.main import app, DIST_DIR


def test_c1_gzip_compression_for_js_asset_and_health():
    assets_dir = DIST_DIR / "assets"
    js_files = sorted(p for p in assets_dir.glob("*.js") if p.stat().st_size >= 1000)
    assert js_files, "Expected built .js assets >= 1000 bytes in dist/assets (run npm run build)"
    target_url = f"/assets/{js_files[0].name}"

    with TestClient(app) as client:
        # 1. With Accept-Encoding: gzip -> Content-Encoding: gzip
        gz_res = client.get(target_url, headers={"Accept-Encoding": "gzip"})
        assert gz_res.status_code == 200
        assert gz_res.headers.get("content-encoding") == "gzip"
        assert len(gz_res.text) > 500

        # 2. Without gzip -> plain bytes (no Content-Encoding: gzip)
        plain_res = client.get(target_url, headers={"Accept-Encoding": "identity"})
        assert plain_res.status_code == 200
        assert plain_res.headers.get("content-encoding") != "gzip"
        assert plain_res.text == gz_res.text

        # 3. API /health still works
        health_res = client.get("/api/health")
        assert health_res.status_code == 200
