#!/bin/bash
# Draws everything still missing, one picture at a time. Safe to stop and start again: finished pictures are skipped.
#   tools/art/queue.sh
cd "$(dirname "$0")/../.."
T=${ZAIKORA_ART_TOOLS:-$HOME/zaikora-art-tools}
sheet() { # hero kind seed reference
  ls "$T/$1-originals/" | grep -q -- "-$3.png$" || HERO=$1 tools/art/sheet.sh "$2" "$3" "$T/$1-originals" "$T/$1-originals/$4" 2>&1 | grep -E "saved|rror"
}
pose() { # drawing words
  [ -f "$T/kai-pilot/$1.png" ] || tools/art/redraw.sh "$T/kai-poses/kai_karate_$1.png" "$T/kai-approved/side.png" 301 "$T/kai-pilot/$1.png" "$2" 2>&1 | grep -E "saved|rror"
}
sheet mira front 131 mira-front.png
sheet ren front 231 ren-front.png
base=100
for hero in mira ren; do
  n=$((base + 40))
  for mood in "neutral, calm, relaxed closed mouth" "furious anger, brows pulled hard down, teeth bared, shouting" "determined, confident smirk, narrowed focused eyes" "hurt, wincing in pain, one eye shut, gritted teeth" "happy, warm open smile, bright eyes" "surprised, wide open eyes, raised brows, open mouth"; do
    n=$((n + 1)); sheet $hero "face:$mood" $n $hero-head.png
  done
  base=200
done
for i in 01 02 04 05 06 07; do pose kaLead_$i "Mouth closed, focused eyes, one fist in front, the other fist at the hip."; done
for i in 01 02 03 05 06 07; do pose kaRound_$i "Fierce focused face, fists clenched."; done
for i in 01 02 03 04 05 06 07 08; do pose walk_$i "Walking forward in guard, mouth closed, one fist raised in front of the chin, the other fist at the hip."; done
