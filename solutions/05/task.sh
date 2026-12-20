#!/usr/bin/env bash
IFS= read -r name
if [[ -z $name ]]; then
    printf 'empty\n' >&2
    exit 1
fi
printf 'owner=%s\n' "$name"
