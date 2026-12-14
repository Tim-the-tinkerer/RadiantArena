#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"

LAUNCH=true
for arg in "$@"; do
    case "${arg}" in
        --no-launch) LAUNCH=false ;;
    esac
done

APP="RadiantArena.app"
BUNDLE_ID="com.radiantarena.app"
if [[ -z "${DEVELOPER_DIR:-}" ]]; then
    if [[ -d /Applications/Xcode.app/Contents/Developer ]]; then
        export DEVELOPER_DIR="/Applications/Xcode.app/Contents/Developer"
    fi
fi

VERSION="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' AppInfo.plist 2>/dev/null || echo "unknown")"

if [[ ! -f Assets/AppIcon.icns ]]; then
    if [[ -f Scripts/GenerateAppIcon.swift ]]; then
        echo "Generating app icon..."
        swift Scripts/GenerateAppIcon.swift
    fi
fi

echo "Building Radiant Arena ${VERSION} (release)..."
swift build -c release

BIN=".build/release/RadiantArena"
if [[ -x ".build/apple/Products/Release/RadiantArena" ]]; then
    BIN=".build/apple/Products/Release/RadiantArena"
fi
if [[ ! -x "${BIN}" ]]; then
    echo "error: expected binary at ${BIN}" >&2
    exit 1
fi

echo "Assembling ${APP}..."
rm -rf "${APP}"
mkdir -p "${APP}/Contents/MacOS"
mkdir -p "${APP}/Contents/Resources"
cp "${BIN}" "${APP}/Contents/MacOS/RadiantArena"
chmod +x "${APP}/Contents/MacOS/RadiantArena"
cp AppInfo.plist "${APP}/Contents/Info.plist"

if [[ -d .build/release/RadiantArena_RadiantArena.bundle ]]; then
    cp -R .build/release/RadiantArena_RadiantArena.bundle "${APP}/Contents/Resources/"
fi
if [[ -d .build/apple/Products/Release/RadiantArena_RadiantArena.bundle ]]; then
    cp -R .build/apple/Products/Release/RadiantArena_RadiantArena.bundle "${APP}/Contents/Resources/"
fi
# Web is already inside the SPM bundle above. GameWebView loads that copy
# first. Copying Sources/Web into Contents/Resources as well shipped three.js twice.

if [[ -f Assets/AppIcon.icns ]]; then
    cp Assets/AppIcon.icns "${APP}/Contents/Resources/"
fi

echo "Signing ${APP}..."
xattr -cr "${APP}" 2>/dev/null || true
codesign --force --sign - --identifier "${BUNDLE_ID}" --timestamp=none "${APP}/Contents/MacOS/RadiantArena"
codesign --force --sign - --identifier "${BUNDLE_ID}" --timestamp=none "${APP}"

echo "Done: ${APP} (v${VERSION})"
if [[ "${LAUNCH}" == "true" ]]; then
    osascript -e 'tell application "Radiant Arena" to quit' 2>/dev/null || true
    pkill -x RadiantArena 2>/dev/null || true
    sleep 0.3
    echo "Launching..."
    open "${APP}"
fi
