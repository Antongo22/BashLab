#!/usr/bin/env bash
probe() {
    case "$1" in
        blue)  printf '%s ok\n' "$1" ;;
        green) printf '%s down\n' "$1" ; return 1 ;;
        *)     printf '%s unknown\n' "$1" ; return 1 ;;
    esac
}

status=0
for node in "$@"; do
    probe "$node" || status=1
done
exit "$status"
