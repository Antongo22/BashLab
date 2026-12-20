#!/usr/bin/env bash
app=$1
# Подбери права отдельно для каждого файла
chmod 644 "$app/token"
