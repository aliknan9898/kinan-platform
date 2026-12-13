#!/bin/bash
set -eu
mkdir -p smoke-results
cat > "$RUNNER_TEMP/fixture.py" <<'PY'
from http.server import BaseHTTPRequestHandler,ThreadingHTTPServer
import pathlib
class Handler(BaseHTTPRequestHandler):
 def do_GET(self):
  if self.path.startswith('/ok-'):
   print(self.path,flush=True)
   self.send_response(204)
   self.end_headers()
   return
  html=b"""<!doctype html><meta name="viewport" content="width=device-width"><style>body{font:22px sans-serif;text-align:center;padding:80px 10px;color:#036747}</style><h1>KINAN</h1><p id="result">Starting</p><script>
  async function run(){
    const n=window.KinanNative;
    if(!n || !navigator.userAgent.includes("KinanApp/1.0.1")) throw Error("missing bridge or UA");
    const info=await n.call("appInfo");
    if(info.platform!=="android"||info.flavor!=="dev")throw Error("wrong app");
    await n.call("ready");
    await n.call("themeChanged",{mode:"light",color:"#FFFFFF"});
    await n.call("modal",{open:true});
    await n.call("modal",{open:false});
    let rejected=false;try{await n.call("invalid")}catch(e){rejected=true}
    if(!rejected)throw Error("unknown call");
    const restored=document.cookie.includes("testsession=1");
    document.cookie="testsession=1; max-age=3600; path=/";
    const step=location.hash.includes("orders/qa123")?"order":restored?"restored":"boot";
    document.querySelector("p").innerText="Android bridge "+step+" OK";
    await fetch("/ok-"+step);
  }
  run().catch(e=>{document.querySelector("p").innerText=e.message});
  </script>"""
  self.send_response(200)
  self.send_header('Content-Type','text/html')
  self.end_headers()
  self.wfile.write(html)
ThreadingHTTPServer(('127.0.0.1',3000),Handler).serve_forever()
PY
python -u "$RUNNER_TEMP/fixture.py" > "$RUNNER_TEMP/fixture.log" 2>&1 &
server=$!
app=shop.kinan.app.dev
trap 'kill "$server" || true; cat "$RUNNER_TEMP/fixture.log"; adb logcat -d -s AndroidRuntime:E flutter:E | tail -40' EXIT
adb install mobile/build/app/outputs/flutter-apk/app-dev-debug.apk
check_step() {
  for i in $(seq 1 50); do
    if grep -q "^/ok-$1" "$RUNNER_TEMP/fixture.log"; then sleep 2; adb exec-out screencap -p > "smoke-results/$1.png"; return 0; fi
    sleep 2
  done
  adb exec-out screencap -p > "smoke-results/failure-$1.png"
  return 1
}
adb shell am start -W -n "$app/shop.kinan.app.MainActivity"
check_step boot
adb shell am force-stop "$app"
adb shell am start -W -n "$app/shop.kinan.app.MainActivity"
check_step restored
adb shell am start -W -a android.intent.action.VIEW -d https://kinan.shop/orders/qa123 -p "$app"
check_step order
