#!/usr/bin/env bash
# В первой колонке статус, во второй путь
awk '{ print $2 }' access.log | sort
