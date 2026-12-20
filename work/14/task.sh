#!/usr/bin/env bash
# Что останется от report, если файла нет?
cat "$1" | sort -u > report
