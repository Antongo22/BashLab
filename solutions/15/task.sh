#!/usr/bin/env bash
usage() {
    printf 'usage\n' >&2
    exit 2
}
active=$(cat current) || exit 1
case "${1:-}" in
    deploy)
        [[ $# == 2 && $2 =~ ^v[0-9]+$ ]] || usage
        target=$2
        health="releases/$target/health"
        if [[ ! -f $health || $(cat "$health") != ok ]]; then
            printf 'unhealthy\n' >&2
            exit 1
        fi
        ;;
    rollback)
        [[ $# == 1 ]] || usage
        target=$(cat previous) || exit 1
        ;;
    *) usage ;;
esac
if [[ $target != "$active" ]]; then
    printf '%s\n' "$active" > previous || exit 1
    printf '%s\n' "$target" > current || exit 1
fi
printf 'active=%s\n' "$target"
