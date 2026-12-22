#!/bin/bash
# bash sound_run.sh <seed> <port> [secs] [wav 0|1] : the page's numbers for sound_check.mjs -> shots/snd_<seed>.json
cd "$(dirname "$0")"; node shot.mjs "http://127.0.0.1:8821/$(basename "$(cd .. && pwd)")/work/main.html?qa" - "globalThis.WAV=${4:-0};$(sed "s/SEED/$(($1*7919+13))/;s/SECS/${3:-60}/" sound_page.js)" 640 360 $2 > shots/snd_$1.json
