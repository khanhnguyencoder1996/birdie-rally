#!/bin/bash
# bash gate/pictures.sh [page] [--only worst,start,stop,strokes,dive] [--card] : pictures for a person, a few minutes. Run the gate on the page first: the worst moments come from its report.
# Drawn by the processor, so nobody has to wait for the graphics card; --card draws on it, through its queue.
cd "$(dirname "$0")"; case " $* " in *" --card "*) exec bash "${GPU_LOCK:-E:/roblox-shorts/tools/gpu_run.sh}" badminton node "$PWD/pictures.mjs" "$@";; *) exec node pictures.mjs "$@";; esac
