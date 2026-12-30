#!/bin/bash
# Changes one thing in a finished design: tools/art/rival-fix.sh <input.png> <output.png> <seed> "<what to change>"
T=${ZAIKORA_ART_TOOLS:-$HOME/zaikora-art-tools}; [ -f "$2" ] && exit
HF_HUB_OFFLINE=1 "$T/env/bin/mflux-generate-flux2-edit" --model "$T/klein4b-4bit" --base-model flux2-klein-4b --image-paths "$1" \
  --seed "$3" --steps 4 --width 768 --height 1024 --low-ram --output "$2" 2>&1 --prompt "$4 Everything else stays exactly the same: the same person, face, pose, costume, colours, clean black ink outlines, two-tone cel shading and plain light grey background. No text." | grep -E "saved|rror"
