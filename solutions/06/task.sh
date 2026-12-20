#!/usr/bin/env bash
for service in "$@"; do
    printf '%s\n' "$service"
done > services.txt
