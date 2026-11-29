"""Serve one local copy of the scroll room on a fresh browser origin."""

from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[2]
    handler = partial(SimpleHTTPRequestHandler, directory=str(root))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        port = server.server_port
        print(f"http://127.0.0.1:{port}/prototypes/scroll-room/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
