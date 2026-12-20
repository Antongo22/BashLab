#!/usr/bin/env bash
while IFS= read -r host || [[ -n $host ]]; do
    [[ -z $host || $host == '#'* ]] && continue
    printf 'node=%s\n' "$host"
done < hosts.txt
