#!/usr/bin/env bash
probe() {
    # Разбери имя узла через case
    printf '%s ok\n' "$1"
}

for node in "$@"; do
    probe "$node"
done
# Верни общий статус
