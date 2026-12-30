#!/bin/bash
# The whole drawing list in order, one picture at a time. Safe to stop and start again: finished pictures are skipped.
# People who look the same as someone else ("same" in words.json) aren't drawn twice.
cd "$(dirname "$0")/../.."
list() { python3 -c 'import json,sys; print(*[f"{sys.argv[2]}:{n}" for n in json.load(open("tools/art/words.json"))[sys.argv[1]]])' "$1" "$2"; }
tools/art/world.sh panel:{seals,crack,chamber,order,road,river,camp,north,lighthouse}
tools/art/world.sh $(list places place)
tools/art/world.sh $(list people person)
tools/art/queue.sh
tools/art/queue-corrections.sh
