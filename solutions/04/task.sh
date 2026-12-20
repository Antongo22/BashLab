#!/usr/bin/env bash
port=${1:-}
if [[ $port =~ ^[1-9][0-9]{0,4}$ ]] && (( port <= 65535 )); then
    printf 'ok\n'
else
    printf 'bad port\n' >&2
    exit 2
fi
