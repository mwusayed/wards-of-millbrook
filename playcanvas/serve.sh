#!/bin/bash
# Serves the repo root on :5301 (PlayCanvas build at /playcanvas/local/index.html) and the original Vite build (dist/) on :5302.
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
curl -s -o /dev/null http://localhost:5301/playcanvas/local/index.html || (cd "$ROOT" && nohup python3 -m http.server 5301 >/dev/null 2>&1 &)
[ -d "$ROOT/dist" ] && { curl -s -o /dev/null http://localhost:5302/index.html || (cd "$ROOT/dist" && nohup python3 -m http.server 5302 >/dev/null 2>&1 &); }
sleep 1; echo "port build: http://localhost:5301/playcanvas/local/index.html"
