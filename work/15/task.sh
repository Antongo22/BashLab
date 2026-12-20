#!/usr/bin/env bash
active=$(cat current)
case "${1:-}" in
    deploy)
        # Проверь версию и health до записи
        ;;
    rollback)
        # Возьми сохранённую версию
        ;;
esac
printf 'active=%s\n' "$active"
