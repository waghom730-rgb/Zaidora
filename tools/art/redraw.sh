#!/bin/bash
# Redraws one exported pose (tools/art/pilot-poses.mjs) in a hero's approved look. ROUGH ART: every result needs checking.
#   tools/art/redraw.sh <pose.png> <approved side view.png> <seed> <output.png> [extra words about this pose]
set -euo pipefail
tools=${ZAIKORA_ART_TOOLS:-$HOME/zaikora-art-tools}
guide=$(mktemp -d)/pose.png
# A 480 px square around the fighter, enlarged to 768. tools/art/cut.mjs undoes exactly this.
ffmpeg -v error -y -f lavfi -i color=0xd0d2d6:s=620x560 -i "$1" -filter_complex "[0][1]overlay=shortest=1,crop=480:480:70:15,scale=768:768:flags=lanczos" -frames:v 1 "$guide"
HF_HUB_OFFLINE=1 "$tools/env/bin/mflux-generate-flux2-edit" --model "$tools/klein4b-4bit" --base-model flux2-klein-4b \
  --image-paths "$guide" "$2" --seed "$3" --steps 4 --width 768 --height 768 --low-ram --output "$4" \
  --prompt "Redraw the fighter of image 1 in the finished drawing style, face, body and costume of image 2. Keep the pose, limb angles, position, size and side-on camera of image 1 exactly: head, both arms, hips, both knees and both feet stay in the same places. ${5:-} Natural muscular arms and legs instead of tubes. Hands are real clenched fists with visible knuckles and bare fingers, white cloth wrap only around the palm and wrist. One small crossed scar on the cheek. Professional hand-drawn 2D anime fighting game sprite, clean black ink outlines, crisp two-tone cel shading, plain flat light grey background, no floor shadow, no effects, no text."
