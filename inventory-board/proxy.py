#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
可选：库存看板 CORS 代理 + 静态服务器（仅用 Python 标准库，无需 pip 安装）

适用场景：
  1. 在线表格的 CSV 链接不允许浏览器跨域访问（CORS 报错）；
  2. 不想把上游表格地址直接暴露给访客；
  3. 内网部署，由本服务统一读取 CSV 并提供给页面。

用法：
  # 方式 A：不配置上游，直接读取本地 data/inventory.csv（等价于 start.sh，但带 CORS 头）
  python3 proxy.py 8000

  # 方式 B：代理在线表格 CSV（把地址换成你的公开 CSV 直链）
  INVENTORY_CSV_URL="https://docs.google.com/spreadsheets/d/xxxx/export?format=csv" \
    python3 proxy.py 8000

然后把 config.js 里的 dataSource 改为 'proxy'，页面会请求 /api/inventory。
"""
import os
import sys
import urllib.request
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

ROOT = os.path.dirname(os.path.abspath(__file__))
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
UPSTREAM = os.environ.get("INVENTORY_CSV_URL", "").strip()


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        # 统一允许任意页面/本地文件跨域读取接口（只发一次）
        self.send_header("Access-Control-Allow-Origin", "*")
        super().end_headers()

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if path == "/api/inventory":
            return self.serve_inventory()
        return super().do_GET()

    def serve_inventory(self):
        try:
            if UPSTREAM:
                req = urllib.request.Request(
                    UPSTREAM,
                    headers={"User-Agent": "inventory-board/1.0"},
                )
                with urllib.request.urlopen(req, timeout=15) as resp:
                    body = resp.read()
                    ctype = resp.headers.get("Content-Type", "text/csv; charset=utf-8")
            else:
                with open(os.path.join(ROOT, "data", "inventory.csv"), "rb") as f:
                    body = f.read()
                ctype = "text/csv; charset=utf-8"

            self.send_response(200)
            self.send_header("Content-Type", ctype)
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)
        except Exception as exc:  # noqa: BLE001 - 任何上游错误都返回 502 文本
            msg = ("inventory proxy error: %s" % exc).encode("utf-8")
            self.send_response(502)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.end_headers()
            self.wfile.write(msg)


if __name__ == "__main__":
    print("=" * 50)
    print(" 库存看板代理服务已启动：http://localhost:%d" % PORT)
    print(" 接口地址：http://localhost:%d/api/inventory" % PORT)
    if UPSTREAM:
        print(" 上游 CSV：%s" % UPSTREAM)
    else:
        print(" 未设置 INVENTORY_CSV_URL，使用本地 data/inventory.csv")
    print(" Ctrl+C 停止")
    print("=" * 50)
    ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
