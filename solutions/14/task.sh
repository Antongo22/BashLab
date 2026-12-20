#!/usr/bin/env bash
set -o pipefail
tmp=$(mktemp ./report.XXXXXX) || exit 1
trap 'rm -f "$tmp"' EXIT
if cat "$1" | sort -u > "$tmp"; then
    mv "$tmp" report
else
    exit 1
fi
