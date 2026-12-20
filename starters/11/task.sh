#!/usr/bin/env bash
port=$1
# Как заменить активную строку без дублей?
printf 'PORT=%s\n' "$port" >> app.conf
