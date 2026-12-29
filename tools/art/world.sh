#!/bin/bash
# Redraws backgrounds and characters over the guides from export-world.mjs, one at a time. Finished pictures are skipped.
#   tools/art/world.sh place:dojo person:kaen ...      (no names = everything)
cd "$(dirname "$0")/../.."
T=${ZAIKORA_ART_TOOLS:-$HOME/zaikora-art-tools}
mkdir -p "$T/world/new/places" "$T/world/new/people"
[ $# -gt 0 ] || set -- $(cd "$T/world" && ls places | sed 's/^/place:/;s/.png$//'; cd "$T/world" && ls people | sed 's/^/person:/;s/.png$//')
flux() { # output seed width height prompt reference
  HF_HUB_OFFLINE=1 "$T/env/bin/mflux-generate-flux2-edit" --model "$T/klein4b-4bit" --base-model flux2-klein-4b --image-paths "$6" \
    --prompt "$5" --seed "$2" --steps 4 --width "$3" --height "$4" --low-ram --output "$1" 2>&1 | grep -E "saved|rror"
}
for item in "$@"; do
  kind=${item%%:*} name=${item#*:}
  if [ "$kind" = place ]; then
    out="$T/world/new/places/$name.png"; [ -f "$out" ] && continue
    flux "$out" "${SEED:-401}" 1280 720 "Repaint this picture as a finished background painting for a 2D anime fighting game: rich hand-painted anime film scenery, detailed natural materials, real depth and atmosphere, beautiful light. Keep the same place, the same landmarks in the same positions, the same time of day and colours, the same straight side-on camera. Keep the wide flat empty floor across the bottom quarter with its top edge at exactly the same height. Nobody in the picture, no text, no writing, no watermark. ${WORDS:-}" "$T/world/places/$name.png"
  else
    out="$T/world/new/people/$name.png"; [ -f "$out" ] && continue
    guide=$(mktemp -d)/pose.png
    ffmpeg -v error -y -f lavfi -i color=0xd0d2d6:s=620x560 -i "$T/world/people/$name.png" -filter_complex "[0][1]overlay=shortest=1,crop=480:480:70:15,scale=768:768:flags=lanczos" -frames:v 1 "$guide"
    flux "$out" "${SEED:-401}" 768 768 "Redraw this fighting game character as a finished professional hand-drawn 2D anime sprite. Keep the same person, apparent age, face shape, skin colour, hair, headwear, costume pieces and colours. Keep the pose, limb angles, position, size and side-on camera exactly. Natural arms and legs instead of tubes, expressive face, real cloth folds, real hands with visible fingers and knuckles, exactly two hands. Clean black ink outlines of varied width, crisp two-tone cel shading, plain flat light grey background, no floor shadow, no effects, no text. ${WORDS:-}" "$guide"
  fi
done
