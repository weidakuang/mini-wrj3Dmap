from __future__ import annotations

import http.server
import os
import socketserver
from pathlib import Path


PORT = 18765
ROOT = Path(__file__).resolve().parent / "app"


class ReusableTCPServer(socketserver.TCPServer):
    allow_reuse_address = True


def main() -> None:
    os.chdir(ROOT)
    handler = http.server.SimpleHTTPRequestHandler
    httpd = ReusableTCPServer(("127.0.0.1", PORT), handler)
    print(f"DJI Mini 5 Pro 航点规划台已启动：http://127.0.0.1:{PORT}")
    httpd.serve_forever()


if __name__ == "__main__":
    main()
