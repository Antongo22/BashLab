#!/usr/bin/env bash
app=$1
chmod 600 "$app/token"
chmod 750 "$app/start.sh"
