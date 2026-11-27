#!/usr/bin/env bash
# Android smoke test, run by .github/workflows/android-smoke.yml on an emulator:
# installs Solana Mobile's Fake Wallet and the Leash APK, then does what a judge does:
# connect the wallet, get test funds, create a vault (sign and send). Screenshots and the
# log go to e2e-out/. Usage: smoke.sh <leash.apk> <fakewallet.apk>
set -uo pipefail
LEASH_APK=$1
WALLET_APK=$2
OUT=e2e-out
mkdir -p "$OUT"
LEASH=com.leashsolana.app
WALLET=com.solana.mobilewalletadapter.fakewallet

shot() { adb exec-out screencap -p > "$OUT/$1.png"; echo "screenshot: $1"; }

# Finds a view whose text (or content description) matches $1 and taps its centre.
# Retries for up to $2 seconds (default 30) while screens load.
tap_text() {
  local text=$1 wait=${2:-30} end=$((SECONDS + ${2:-30}))
  while [ $SECONDS -lt $end ]; do
    adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
    adb pull /sdcard/ui.xml "$OUT/ui.xml" >/dev/null 2>&1
    local bounds
    bounds=$(python3 - "$OUT/ui.xml" "$text" <<'PY'
import re, sys, xml.etree.ElementTree as ET
root = ET.parse(sys.argv[1]).getroot()
want = sys.argv[2].lower()
nodes = list(root.iter("node"))
label = lambda n: (n.get("text") or n.get("content-desc") or "").strip().lower()
# An exact match first (the "AUTHORIZE" button, not the "AUTHORIZE DAPP" heading), else a prefix.
match = next((n for n in nodes if label(n) == want), None) or next(
    (n for n in nodes if label(n).startswith(want)), None
)
if match is not None:
    x1, y1, x2, y2 = map(int, re.findall(r"\d+", match.get("bounds")))
    print((x1 + x2) // 2, (y1 + y2) // 2)
PY
)
    if [ -n "$bounds" ]; then
      adb shell input tap $bounds
      echo "tapped: $text"
      return 0
    fi
    sleep 2
  done
  echo "NOT FOUND after ${wait}s: $text"
  return 1
}

# Waits until the screen shows $1 (or fails after $2 seconds).
wait_text() {
  local end=$((SECONDS + ${2:-60}))
  while [ $SECONDS -lt $end ]; do
    adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
    adb pull /sdcard/ui.xml "$OUT/ui.xml" >/dev/null 2>&1
    grep -qi "$1" "$OUT/ui.xml" && { echo "seen: $1"; return 0; }
    sleep 2
  done
  echo "NOT SEEN: $1"
  return 1
}

failed=0
adb logcat -c
adb install -r "$WALLET_APK" && adb install -r "$LEASH_APK" || exit 1

# 1. The Fake Wallet needs a seed phrase before it can sign.
adb shell monkey -p $WALLET -c android.intent.category.LAUNCHER 1 >/dev/null
sleep 5
tap_text "Generate" 30 || true
sleep 2
shot 01-fakewallet

# 2. Leash starts and shows the connect screen.
adb shell monkey -p $LEASH -c android.intent.category.LAUNCHER 1 >/dev/null
wait_text "Connect wallet" 90 || failed=1
shot 02-leash-connect

# 3. Connect through Mobile Wallet Adapter: the Fake Wallet asks to authorize.
tap_text "Connect wallet" 10 || failed=1
tap_text "Authorize" 60 || failed=1
wait_text "Set up your vault" 60 || failed=1
shot 03-connected-setup

# 4. Test funds from the hosted faucet, then create the vault (sign and send in the wallet).
tap_text "Get test funds" 10 || failed=1
wait_text "Test SOL and 100 test USDC sent" 90 || failed=1
shot 04-funded
tap_text "Create vault" 10 || failed=1
# The wallet may show an authorize step and a send step; approve whatever it asks.
for _ in 1 2 3; do tap_text "Authorize" 20 || tap_text "Send transaction to cluster" 5 || true; done
wait_text "Vault balance" 120 || failed=1
shot 05-vault

# Crashes, if any.
adb logcat -d > "$OUT/logcat.txt"
if grep -E "FATAL EXCEPTION|AndroidRuntime: Process: $LEASH" "$OUT/logcat.txt"; then
  echo "Leash crashed"
  failed=1
fi
exit $failed
