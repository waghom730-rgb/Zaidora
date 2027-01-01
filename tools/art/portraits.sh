#!/bin/bash
# Close-up portraits of the people of the road, one at a time, into $ZAIKORA_ART_TOOLS/faces. Finished ones are skipped. Every result needs checking.
#   tools/art/portraits.sh foe_miraDevika foe_renScout ...      (SEED=602 for another try, WORDS="..." to add something)
cd "$(dirname "$0")/../.."
T=${ZAIKORA_ART_TOOLS:-$HOME/zaikora-art-tools}
mkdir -p "$T/faces"
for name in "$@"; do
  out="$T/faces/$name.png"; [ -f "$out" ] && continue
  [ "$(df -m "$HOME" | awk 'END{print $4}')" -gt 1500 ] || { echo "Less than 1.5 GB free on the disk: stopped before $name"; exit 1; }
  ref=$(mktemp -d)/head.png
  "$T/env/bin/python" tools/art/head-crop.py "$name" "$ref"
  who=$(python3 -c 'import json,sys; print(json.load(open("tools/art/words.json"))["faces"][sys.argv[1]])' "$name")
  HF_HUB_OFFLINE=1 "$T/env/bin/mflux-generate-flux2-edit" --model "$T/klein4b-4bit" --base-model flux2-klein-4b --image-paths "$ref" --seed "${SEED:-601}" --steps 4 --width 640 --height 640 --low-ram --output "$out" \
    --prompt "Extreme close-up portrait seen straight from the front, the head fills the whole picture, cropped at the neck. $who. Natural, detailed, expressive face with real adult proportions, looking at the viewer. ${WORDS:-} Professional hand-drawn 2D anime fighting game art, confident clean black ink outlines of varied width, crisp two-tone cel shading, flat even light, plain light grey background. No text, no effects, no 3D render, no gradients." 2>&1 | grep -iE "error" 
  echo "$name"
done
