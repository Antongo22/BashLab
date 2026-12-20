#!/usr/bin/env bash
# Раздели режимы просмотра и применения
mode=${1:-}
for file in logs/*.log; do
    printf '%s\n' "$file"
done
