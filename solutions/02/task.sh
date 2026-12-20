#!/usr/bin/env bash
root=$1
mkdir -p "$root/logs" "$root/run"
printf 'ready\n' > "$root/run/status"
