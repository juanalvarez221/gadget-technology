#!/usr/bin/env bash
set -euo pipefail
curl -sS -o /tmp/insp.json -w "http %{http_code}\n" \
  -H "content-type: application/json" \
  -H "origin: https://gadgettechnology.com.co" \
  -d '{"message":"tengo 2 millones","messages":[{"role":"user","content":"Hola busco un portatil para estudiar"},{"role":"advisor","content":"ok"},{"role":"user","content":"uso word excel reuniones y mas adelante programar"},{"role":"advisor","content":"ok"},{"role":"user","content":"tengo 2 millones"}]}' \
  https://gadgettechnology.com.co/api/inspector/chat
python3 - <<'PY'
import json
d=json.load(open("/tmp/insp.json"))
print("source=", d.get("source"))
print("products=", len(d.get("productIds") or []))
print("handoff=", "handoff" in d)
c=(d.get("content") or "").lower()
print("claims_empty=", any(x in c for x in ["no tenemos", "no hay modelos", "no tenemos modelos"]))
print("content_ok=", len(d.get("content") or "") > 20)
PY
