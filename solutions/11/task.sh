#!/usr/bin/env bash
port=$1
found=0
while IFS= read -r line; do
    if [[ $line == PORT=* ]]; then
        if (( found == 0 )); then
            printf 'PORT=%s\n' "$port"
            found=1
        fi
    else
        printf '%s\n' "$line"
    fi
done < app.conf > app.new
if (( found == 0 )); then
    printf 'PORT=%s\n' "$port" >> app.new
fi
mv app.new app.conf
