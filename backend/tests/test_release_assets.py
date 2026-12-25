from backend.app.main import DIST_DIR


def test_cache_policy_and_precompressed_variants(client):
    asset = next((DIST_DIR / "assets").glob("vendor-react-*.js"))
    path = "/assets/" + asset.name
    raw = client.get(path, headers={"accept-encoding": "br, gzip;q=0"})
    assert raw.status_code == 200 and "content-encoding" not in raw.headers
    assert raw.content == asset.read_bytes()
    assert "immutable" in raw.headers["cache-control"]
    assert "Accept-Encoding" in raw.headers["vary"]
    encoded = client.get(path, headers={"accept-encoding": "gzip"})
    assert encoded.content == raw.content
    assert encoded.headers["content-encoding"] == "gzip"
    assert "javascript" in encoded.headers["content-type"]
    sidecar = asset.with_suffix(".js.gz")
    if sidecar.exists():
        assert int(encoded.headers["content-length"]) == sidecar.stat().st_size
        assert encoded.headers["etag"] != raw.headers["etag"]
        cached = client.get(path, headers={"accept-encoding": "gzip", "if-none-match": encoded.headers["etag"]})
        assert cached.status_code == 304
    assert client.get(path + ".gz").status_code == 404
    for url in ("/", "/hub", "/sw.js"):
        assert client.get(url).headers["cache-control"] == "no-cache"
    assert client.get("/api/health").headers["cache-control"] == "no-store"


def test_profile_deletion_preflight(client):
    result = client.options("/api/sessions/example", headers={
        "Origin": "http://localhost:5173", "Access-Control-Request-Method": "DELETE"
    })
    assert result.status_code == 200
