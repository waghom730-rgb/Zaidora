#!/bin/bash
# Kai's other expressions, drawn from his approved short-hair face: only the expression changes. Finished pictures are skipped.
#   tools/art/kai-moods.sh <seed> [furious|determined|hurt|happy|surprised]...
set -euo pipefail
T=${ZAIKORA_ART_TOOLS:-$HOME/zaikora-art-tools}
seed=$1; shift; [ $# -gt 0 ] || set -- furious determined hurt happy surprised
for mood in "$@"; do
  out="$T/kai-short/tries/face-$mood-$seed.png"; [ -f "$out" ] && continue
  case $mood in
    furious) look="furious shouting: eyebrows pulled hard down into a V, narrowed eyes, mouth wide open with clenched angry shape showing upper and lower teeth" ;;
    determined) look="determined and confident: eyebrows lowered, eyes slightly narrowed, closed mouth with a clear confident smirk raised on one side" ;;
    hurt) look="hurt, wincing in pain: both eyes squeezed tightly shut as curved lines, eyebrows bent, teeth gritted in a grimace" ;;
    happy) look="happy: relaxed raised eyebrows, warm eyes, a wide open friendly smile showing the upper teeth" ;;
    surprised) look="shocked and amazed: both eyebrows lifted very high and smoothly rounded, not frowning and not sad, eyes opened very wide and round with white visible all around small irises, mouth dropped open in a tall O shape" ;;
  esac
  HF_HUB_OFFLINE=1 "$T/env/bin/mflux-generate-flux2-edit" --model "$T/klein4b-4bit" --base-model flux2-klein-4b \
    --image-paths "$T/kai-short/tries/face-neutral-711.png" --seed "$seed" --steps 4 --width 640 --height 640 --low-ram --output "$out" \
    --prompt "Change only the facial expression of this young man. New expression: $look. Keep exactly the same: short black hair, head shape and size, brown eyes, the one red crossed scar on the cheek at the left side of the picture, black and gold collar, ink outlines, flat cel shading, light grey background. The other cheek is clean. No extra marks on the face, no text." 2>&1 | grep -E "saved|rror" || true
done
