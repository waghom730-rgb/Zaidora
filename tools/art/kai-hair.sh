#!/bin/bash
# Gives Kai's approved drawings his shorter hair and changes nothing else. One picture at a time; finished pictures are skipped.
#   tools/art/kai-hair.sh [seed] [turnaround|stance|face-neutral|...]...
# Reads kai-approved/, writes tries to kai-short/tries/. A person picks the good ones and
# the one red lock is drawn on afterwards (the model leaves it out or turns it into stripes). The hair reference is the game's own Kai,
# or REF=<picture>: once one good face exists, it guides the others.
set -euo pipefail
T=${ZAIKORA_ART_TOOLS:-$HOME/zaikora-art-tools}
seed=${1:-701}; [ $# -gt 0 ] && shift
[ $# -gt 0 ] || set -- turnaround stance face-neutral face-furious face-determined face-hurt face-happy face-surprised
hair="a modern short tousled haircut, black: the top is a few centimetres long, thick choppy pointed tufts pushed up and forward with a jagged silhouette, the tuft tips just touch the top of the forehead; the sides are short and tapered; the forehead and both eyebrows are visible. Not a buzz cut, not shaved, not slicked back, no long fringe over the eyes; the hair is all black, no red streaks"
for name in "$@"; do
  out="$T/kai-short/tries/$name-$seed.png"; [ -f "$out" ] && continue
  w=640 h=640 more="Same face, same expression, same crossed scar on the same cheek, same collar."
  case $name in
    turnaround) w=1024 h=768 more="The back view shows the same short hair from behind with a clean nape. The same three figures, poses, faces, crossed scar, costume and floor line." ;;
    stance) w=768 h=1120 more="Same pose, fists, face, crossed scar and costume." ;;
  esac
  HF_HUB_OFFLINE=1 "$T/env/bin/mflux-generate-flux2-edit" --model "$T/klein4b-4bit" --base-model flux2-klein-4b \
    --image-paths "$T/kai-approved/$name.png" "${REF:-$T/kai-short/ref/head.png}" --seed "$seed" --steps 4 --width $w --height $h --low-ram --output "$out" \
    --prompt "Give the young man of image 1 a new haircut and keep everything else of image 1 exactly the same: $hair, like the hair of image 2; $more Clean black ink outlines, crisp two-tone cel shading, plain light grey background, no text." 2>&1 | grep -E "saved|rror" || true
done
