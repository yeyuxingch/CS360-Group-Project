"""
独立启动入口 —— 由 PyInstaller 打包后双击运行。

职责：
1. 找到内嵌的前端 dist/ 目录，挂载为 FastAPI 静态文件
2. 用 uvicorn 在随机可用端口启动 FastAPI
3. 自动打开浏览器
4. 优雅处理 Ctrl+C 和窗口关闭
"""

from __future__ import annotations

import os
import socket
import sys
import threading
import time
import webbrowser
from pathlib import Path


# ── 找到资源目录（PyInstaller 打包后在 _MEIPASS 里）──────────────────────────
def resource_dir() -> Path:
    if hasattr(sys, "_MEIPASS"):
        return Path(sys._MEIPASS)          # type: ignore[attr-defined]
    # 开发时直接运行：当前文件在项目根
    return Path(__file__).parent


BASE = resource_dir()

# ── 把项目根加入 sys.path，让 optimal_samples_system 可以被导入 ─────────────
if str(BASE) not in sys.path:
    sys.path.insert(0, str(BASE))

# ── 结果数据库目录：放在用户主目录，保证可写且持久 ───────────────────────────
RESULTS_DIR = Path.home() / "OSS_results_db"
RESULTS_DIR.mkdir(parents=True, exist_ok=True)
os.environ["OSS_RESULTS_DIR"] = str(RESULTS_DIR)


def find_free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def open_browser(port: int) -> None:
    """延迟 1.5 秒后打开浏览器，确保服务已就绪。"""
    time.sleep(1.5)
    webbrowser.open(f"http://127.0.0.1:{port}")


def main() -> None:
    import uvicorn

    # 动态给 FastAPI app 挂载前端静态文件
    from api.main import app
    from fastapi.staticfiles import StaticFiles

    dist_dir = BASE / "frontend_dist"
    if dist_dir.exists():
        from starlette.exceptions import HTTPException as StarletteHTTPException

        # SPA 专用 StaticFiles：找不到文件时回退 index.html，让 React Router 接管路由
        class SPAStaticFiles(StaticFiles):
            async def get_response(self, path: str, scope):
                try:
                    return await super().get_response(path, scope)
                except StarletteHTTPException as exc:
                    if exc.status_code == 404:
                        return await super().get_response("index.html", scope)
                    raise

        # 挂载整个 frontend_dist 到根路径；/api/* 已在前面注册，优先匹配
        app.mount("/", SPAStaticFiles(directory=str(dist_dir), html=True), name="frontend")

    port = find_free_port()

    # 在后台线程里打开浏览器
    threading.Thread(target=open_browser, args=(port,), daemon=True).start()

    print(f"启动中... 浏览器将自动打开 http://127.0.0.1:{port}")

    uvicorn.run(app, host="127.0.0.1", port=port, log_level="warning")


if __name__ == "__main__":
    main()
