#!/usr/bin/env bash
# ==============================================================
#  一键打包脚本（macOS）
#  运行后生成 dist/OptimalSamplesSystem.app
# ==============================================================
set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"

GREEN='\033[0;32m'; CYAN='\033[0;36m'; BOLD='\033[1m'; RESET='\033[0m'

echo -e "${BOLD}=== Optimal Samples System — 打包工具 ===${RESET}"
echo ""

# 1. 安装打包依赖
echo -e "${CYAN}[1/4] 安装 Python 依赖...${RESET}"
pip3 install -r "$ROOT/api/requirements.txt" -q
pip3 install pyinstaller -q

# 2. 构建前端
echo -e "${CYAN}[2/4] 构建前端静态文件...${RESET}"
npm install --prefix "$ROOT/frontend" --silent
npm run build --prefix "$ROOT/frontend" --silent

# 3. 清理旧产物
echo -e "${CYAN}[3/4] 清理旧构建...${RESET}"
rm -rf "$ROOT/dist" "$ROOT/build"

# 4. PyInstaller 打包
echo -e "${CYAN}[4/4] 打包中（首次约需 2-3 分钟）...${RESET}"
cd "$ROOT"
pyinstaller OptimalSamplesSystem.spec --noconfirm

echo ""
echo -e "${GREEN}${BOLD}✅ 打包完成！${RESET}"
echo ""
echo -e "  📦 macOS 应用：${CYAN}dist/OptimalSamplesSystem.app${RESET}"
echo "     双击即可运行，可拖入 Applications 文件夹"
echo ""
echo -e "  📁 也可以分发整个文件夹：${CYAN}dist/OptimalSamplesSystem/${RESET}"
echo ""
