#!/usr/bin/env bash
case "${1:-}" in
    --dry-run) ;;
    --apply) mkdir -p archive ;;
    *) printf 'usage\n' >&2; exit 2 ;;
esac
shopt -s nullglob
for file in logs/*.log; do
    if [[ $1 == --dry-run ]]; then
        printf '%s\n' "${file##*/}"
    else
        mv "$file" archive/
    fi
done
