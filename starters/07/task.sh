#!/usr/bin/env bash
while IFS= read -r host; do
    # Какие строки пропустить?
    printf '%s\n' "$host"
done < hosts.txt
