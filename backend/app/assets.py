"""Serve Vite's versioned assets without recompressing the game per request."""
import re
from starlette.datastructures import Headers
from starlette.exceptions import HTTPException
from starlette.middleware.gzip import GZipMiddleware
from starlette.staticfiles import StaticFiles


def accepts_gzip(value):
    for item in value.lower().split(","):
        name, _, params = item.strip().partition(";")
        if name.strip() == "gzip":
            if not params:
                return True
            try:
                key, _, weight = params.partition("=")
                return key.strip() == "q" and 0 < float(weight) <= 1
            except ValueError:
                return False
    return False


class NegotiatedGZip(GZipMiddleware):
    async def __call__(self, scope, receive, send):
        if scope["type"] == "http":
            headers = Headers(scope=scope)
            if "range" in headers or not accepts_gzip(headers.get("accept-encoding", "")):
                return await self.app(scope, receive, send)
        return await super().__call__(scope, receive, send)


class Bundles(StaticFiles):
    async def get_response(self, path, scope):
        if path.endswith(".gz"):
            raise HTTPException(404)
        headers = Headers(scope=scope)
        response = None
        if (path.endswith((".js", ".css")) and "range" not in headers
                and accepts_gzip(headers.get("accept-encoding", ""))):
            try:
                response = await super().get_response(path + ".gz", scope)
            except HTTPException as exc:
                if exc.status_code != 404:
                    raise
            else:
                response.headers["Content-Encoding"] = "gzip"
                response.headers["Content-Type"] = "text/css" if path.endswith(".css") else "text/javascript"
        if response is None:
            response = await super().get_response(path, scope)
        response.headers.add_vary_header("Accept-Encoding")
        if re.search(r"-[\w-]{8}\.(js|css)$", path):
            response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
        return response
