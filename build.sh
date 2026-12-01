#!/usr/bin/env bash
# ===========================================================================
#  One-command build (electron-builder) for Linux, or Windows via Git Bash.
#
#    ./build.sh              Linux: AppImage + tar.gz   (default on Linux)
#    ./build.sh linux-dir    Linux: unpacked folder only (fastest test)
#    ./build.sh windows      Windows: installer + portable (Git Bash on Windows)
#    ./build.sh portable     Windows: portable .exe only  (default on Windows)
#
#  Output goes to ./dist. Works in any electron-builder project.
#  Linux builds must run ON Linux (or WSL with its own clone, not /mnt/c|d):
#  node_modules installed by Windows contain Windows-only native binaries.
# ===========================================================================
set -euo pipefail
cd "$(dirname "$0")"

case "$(uname -s)" in
  MINGW*|MSYS*|CYGWIN*) HOST=windows ;;
  *)                    HOST=linux ;;
esac

MODE="${1:-}"
if [ -z "$MODE" ]; then
  if [ "$HOST" = windows ]; then MODE=portable; else MODE=linux; fi
fi

case "$MODE" in
  linux)     PLATFORM=linux;   EB_ARGS=(--linux AppImage tar.gz --x64) ;;
  linux-dir) PLATFORM=linux;   EB_ARGS=(--linux dir --x64) ;;
  windows)   PLATFORM=windows; EB_ARGS=(--win --x64) ;;
  portable)  PLATFORM=windows; EB_ARGS=(--win portable --x64) ;;
  *) echo "[ERROR] Unknown mode '$MODE'. Use: linux, linux-dir, windows or portable." >&2; exit 1 ;;
esac

if [ "$PLATFORM" != "$HOST" ]; then
  echo "[ERROR] '$MODE' builds must run on $PLATFORM (this machine is $HOST)." >&2
  exit 1
fi

command -v node >/dev/null 2>&1 || { echo "[ERROR] Node.js not found. Install it from https://nodejs.org" >&2; exit 1; }
[ -f package.json ] || { echo "[ERROR] package.json not found next to this script." >&2; exit 1; }

APP_NAME=$(node -p "require('./package.json').build.productName")
APP_VER=$(node -p "require('./package.json').version")
echo
echo "===== Building $APP_NAME $APP_VER ($MODE) ====="
echo

if [ "$HOST" = linux ] && pwd | grep -qE '^/mnt/[a-z]/'; then
  echo "[WARN] Building from a Windows drive inside WSL. If the build fails or the app"
  echo "       won't start, clone the repo into your Linux home folder and build there."
fi

# --- Install dependencies the first time -----------------------------------
EB_BIN=node_modules/.bin/electron-builder
[ "$HOST" = windows ] && EB_BIN=node_modules/.bin/electron-builder.cmd
if [ ! -e "$EB_BIN" ]; then
  echo "[1/3] Installing dependencies..."
  export ONNXRUNTIME_NODE_INSTALL=skip
  if [ -f package-lock.json ]; then npm ci; else npm install; fi
else
  echo "[1/3] Dependencies already installed."
fi

# --- KitsuNexus only: build the updater helper if it is missing ------------
if [ -f updater/package.json ]; then
  if [ "$PLATFORM" = linux ] && [ ! -d updater/linux-unpacked ]; then
    echo "[2/3] Building the Linux updater helper..."
    (
      cd updater
      npm install
      npx --no-install electron-builder --linux dir --x64 --publish never
      BIN_DIR=$(find dist -maxdepth 1 -iname '*-unpacked' | head -1)
      [ -n "$BIN_DIR" ] || { echo "[ERROR] updater build produced no *-unpacked folder" >&2; exit 1; }
      rm -rf linux-unpacked
      cp -R "$BIN_DIR" linux-unpacked
    )
  elif [ "$PLATFORM" = windows ] && [ ! -f updater/updater.exe ]; then
    echo "[2/3] Building the Windows updater helper..."
    (
      cd updater
      npm install
      npx --no-install electron-builder --win --x64 --publish never
      cp -f dist/updater.exe updater.exe
    )
  else
    echo "[2/3] Updater helper already built."
  fi
else
  echo "[2/3] No updater helper in this project, skipping."
fi

# --- Build -------------------------------------------------------------------
echo "[3/3] Running electron-builder ${EB_ARGS[*]} ..."
export CSC_IDENTITY_AUTO_DISCOVERY=false
npx --no-install electron-builder "${EB_ARGS[@]}" --publish never

echo
echo "===== BUILD OK ====="
find dist -maxdepth 1 -type f \( -name "*${APP_VER}*.AppImage" -o -name "*${APP_VER}*.tar.gz" -o -name "*${APP_VER}*.exe" -o -name "*${APP_VER}*.zip" \) -print 2>/dev/null || true
[ "$MODE" = linux-dir ] && find dist -maxdepth 1 -type d -name '*-unpacked' -print
echo "Output folder: $(pwd)/dist"
