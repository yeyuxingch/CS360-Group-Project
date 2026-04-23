# -*- mode: python ; coding: utf-8 -*-
"""
PyInstaller 打包配置
生成单文件夹可执行程序，内嵌前端静态文件和所有 Python 依赖。
"""

import sys
from pathlib import Path

ROOT = Path(SPECPATH)  # noqa: F821  (SPECPATH 由 PyInstaller 注入)

# ── 收集所有需要打包的数据文件 ────────────────────────────────────────────────
datas = [
    # 前端构建产物
    (str(ROOT / "frontend" / "dist"), "frontend_dist"),
    # Python 求解器包
    (str(ROOT / "optimal_samples_system"), "optimal_samples_system"),
    # API 模块
    (str(ROOT / "api"), "api"),
]

# ── 隐式导入（动态导入的模块 PyInstaller 可能扫描不到）────────────────────────
hiddenimports = [
    "uvicorn",
    "uvicorn.logging",
    "uvicorn.loops",
    "uvicorn.loops.auto",
    "uvicorn.protocols",
    "uvicorn.protocols.http",
    "uvicorn.protocols.http.auto",
    "uvicorn.protocols.websockets",
    "uvicorn.protocols.websockets.auto",
    "uvicorn.lifespan",
    "uvicorn.lifespan.on",
    "fastapi",
    "fastapi.staticfiles",
    "fastapi.responses",
    "starlette",
    "starlette.routing",
    "starlette.staticfiles",
    "anyio",
    "anyio._backends._asyncio",
    "scipy",
    "scipy.optimize",
    "scipy.sparse",
    "scipy.sparse.linalg",
    "numpy",
    "optimal_samples_system.config",
    "optimal_samples_system.solver",
    "optimal_samples_system.heuristics",
    "optimal_samples_system.exact",
    "optimal_samples_system.storage",
    "optimal_samples_system.validation",
    "optimal_samples_system.tracking",
    "optimal_samples_system.instance",
]

a = Analysis(
    [str(ROOT / "app_main.py")],
    pathex=[str(ROOT)],
    binaries=[],
    datas=datas,
    hiddenimports=hiddenimports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=["tkinter", "matplotlib", "PIL", "PyQt5", "wx"],
    noarchive=False,
)

pyz = PYZ(a.pure)  # noqa: F821

exe = EXE(  # noqa: F821
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name="OptimalSamplesSystem",
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    console=True,          # 保留控制台窗口，方便看日志
    disable_windowed_traceback=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
)

coll = COLLECT(  # noqa: F821
    exe,
    a.binaries,
    a.datas,
    strip=False,
    upx=True,
    upx_exclude=[],
    name="OptimalSamplesSystem",
)

# macOS：额外生成 .app 包
if sys.platform == "darwin":
    app = BUNDLE(  # noqa: F821
        coll,
        name="OptimalSamplesSystem.app",
        bundle_identifier="edu.cs360.optimal-samples",
        info_plist={
            "CFBundleShortVersionString": "1.0.0",
            "CFBundleDisplayName": "Optimal Samples System",
            "LSUIElement": False,   # 在 Dock 显示
        },
    )
