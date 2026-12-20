#!/usr/bin/env bash
awk '$1 >= 500 && $1 < 600 {print $2}' access.log |
    sort | uniq -c | awk '{print $1, $2}'
