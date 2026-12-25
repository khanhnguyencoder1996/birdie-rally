#!/bin/bash
# bash gate/gate.sh [page] : GO or NO GO before any version reaches the players. Without a page: this copy, built as it is published.
#   --only data|body|rules    one part            --jobs late-1,keys   single pages (ids in jobs.mjs)
#   --only data --file <take.npz|take.json> [--fps 60] [--cut 12,140]   ONE new take, before it is merged: what is wrong, at which frames (3 seconds)
#   --write-base              this version is the published one: from now on nothing may get worse than it
#   old/4ca2726               a published version laid out under gate/old/
# Exit code 0: GO. 1: something fails or got worse. The limits, each with what it means for a player: gate/limits.json. The report: gate/out/<stamp>/.
cd "$(dirname "$0")"; exec node gate.mjs "$@"
