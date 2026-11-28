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

# A slow emulator sometimes shows "<app> isn't responding" over everything: press "Wait".
dismiss_anr() {
  grep -qi "responding" "$OUT/ui.xml" 2>/dev/null || return 0
  echo "dismissing a system 'isn't responding' dialog"
  local xy
  xy=$(python3 -c 'import re,sys,xml.etree.ElementTree as E
for n in E.parse(sys.argv[1]).iter("node"):
    if (n.get("text") or "").lower()=="wait":
        a=list(map(int,re.findall(r"\d+",n.get("bounds")))); print((a[0]+a[2])//2,(a[1]+a[3])//2); break' "$OUT/ui.xml")
  if [ -n "$xy" ]; then adb shell input tap $xy; else adb shell input keyevent KEYCODE_BACK; fi
  sleep 2
}

# Finds a view whose text (or content description) matches $1 and taps its centre.
# Retries for up to $2 seconds (default 30) while screens load.
tap_text() {
  local text=$1 wait=${2:-30} end=$((SECONDS + ${2:-30}))
  while [ $SECONDS -lt $end ]; do
    adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
    adb pull /sdcard/ui.xml "$OUT/ui.xml" >/dev/null 2>&1
    dismiss_anr
    local bounds
    bounds=$(python3 - "$OUT/ui.xml" "$text" <<'PY'
import re, sys, xml.etree.ElementTree as ET
root = ET.parse(sys.argv[1]).getroot()
wants = sys.argv[2].lower().split("|")  # "A|B": whichever is on screen, A first
nodes = list(root.iter("node"))
label = lambda n: (n.get("text") or n.get("content-desc") or "").strip().lower()
tappable = [n for n in nodes if n.get("clickable") == "true"]
# Buttons first (the wallet's "AUTHORIZE" button, not its "AUTHORIZE DAPP" heading): an exact
# match, then a prefix; only then any text on screen.
# (Compare with "is None": an XML element without children counts as false in Python.)
match = None
for group in (tappable, nodes):
    for want in wants:
        match = next((n for n in group if label(n) == want), None)
        if match is None:
            match = next((n for n in group if label(n).startswith(want)), None)
        if match is not None:
            break
    if match is not None:
        break
if match is not None:
    print("matched:", match.get("class"), repr(match.get("text")), match.get("bounds"), file=sys.stderr)
    x1, y1, x2, y2 = map(int, re.findall(r"\d+", match.get("bounds")))
    print((x1 + x2) // 2, (y1 + y2) // 2)
PY
)
    if [ -n "$bounds" ]; then
      cp "$OUT/ui.xml" "$OUT/tap-$(echo "$text" | tr -c "A-Za-z0-9\n" "-").xml"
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
    dismiss_anr
    grep -qi "$1" "$OUT/ui.xml" && { echo "seen: $1"; return 0; }
    sleep 2
  done
  echo "NOT SEEN: $1"
  return 1
}

# Taps button $1 in the Fake Wallet until its screen (heading $2) closes. The wallet adds its
# "Status" and "Scope" lines a moment after opening, which moves the buttons down, so a tap
# can land where a button used to be: wait for the screen to settle, then check and retry.
wallet_approve() {
  local button=$1 heading=$2
  for _ in 1 2 3 4; do
    tap_text "$button" 30 || return 1
    sleep 4
    adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
    adb pull /sdcard/ui.xml "$OUT/ui.xml" >/dev/null 2>&1
    dismiss_anr
    grep -qi "$heading" "$OUT/ui.xml" || return 0
    echo "still on: $heading, tapping again"
  done
  return 1
}

failed=0
adb shell settings put global hide_error_dialogs 1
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
wait_text "Verification" 60 || true   # the wallet has finished checking the app
sleep 2
wallet_approve "Authorize" "Authorize dapp" || failed=1
wait_text "Set up your vault" 60 || failed=1
shot 03-connected-setup

# 4. Test funds from the hosted faucet, then create the vault (sign and send in the wallet).
tap_text "Get test funds" 10 || failed=1
wait_text "Test SOL and 100 test USDC sent" 90 || failed=1
shot 04-funded
# The green "sent" banner hides itself after 6 seconds and the buttons move up: wait for that
# before reading where "Create vault" is.
sleep 8
tap_text "Create vault" 10 || failed=1
# The wallet asks to authorize again, then to send. Tap whichever button it shows, quickly:
# the transaction's blockhash expires about a minute after Leash builds it.
for _ in $(seq 1 15); do
  sleep 2
  adb shell dumpsys window | grep -q "mCurrentFocus.*$WALLET" || continue
  tap_text "Send transaction to cluster|Authorize" 10 && { sleep 3; shot 04b-after-wallet; }
done
if ! wait_text "Vault balance" 120; then
  failed=1
  # Print what Leash shows instead (an error message, for example).
  python3 -c 'import sys,xml.etree.ElementTree as E; print("on screen:", [n.get("text") for n in E.parse(sys.argv[1]).iter("node") if n.get("text")])' "$OUT/ui.xml"
fi
shot 05-vault

# Crashes, if any.
adb logcat -d > "$OUT/logcat.txt"
# (Only Leash: other emulator apps such as Gmail crash now and then.)
grep -E "ReactNativeJS" "$OUT/logcat.txt" | tail -20
if grep -E "AndroidRuntime: Process: $LEASH" "$OUT/logcat.txt"; then
  echo "Leash crashed"
  failed=1
fi
exit $failed
