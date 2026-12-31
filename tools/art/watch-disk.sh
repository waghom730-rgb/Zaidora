#!/bin/bash
# Runs a drawing queue and stops it before the disk is full: tools/art/watch-disk.sh tools/art/queue-rest.sh [drawings]
T=${ZAIKORA_ART_TOOLS:-$HOME/zaikora-art-tools}
"$@" & queue=$!
while kill -0 $queue 2>/dev/null; do
  if [ "$(df -m "$HOME" | awk 'NR==2 {print $4}')" -lt 700 ]; then touch "$T/stop-drawing"; pkill -f "output $T/kai-"; echo "stopped: disk nearly full"; fi
  sleep 3
done
date; df -m "$HOME" | awk 'NR==2 {print $4 " MB free"}'
