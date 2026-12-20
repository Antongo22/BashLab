#!/usr/bin/env bash
printf 'APP_ENV=%s\nPORT=%s\n' "${APP_ENV:-dev}" "${PORT:-8080}" > app.env
