#!/usr/bin/env bash
set -u

python -u data-pipeline/local_embedding_server.py &
embedding_pid=$!
node server/src/hosted.js &
backend_pid=$!

stop_services() {
  kill "$embedding_pid" "$backend_pid" 2>/dev/null || true
  wait "$embedding_pid" "$backend_pid" 2>/dev/null || true
}

trap 'stop_services; exit 0' TERM INT
wait -n "$embedding_pid" "$backend_pid"
status=$?
stop_services
exit "$status"
