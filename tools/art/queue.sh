#!/bin/bash
# Draws everything still missing, one picture at a time. Safe to stop and start again: finished pictures are skipped.
#   tools/art/queue.sh
cd "$(dirname "$0")/../.."
T=${ZAIKORA_ART_TOOLS:-$HOME/zaikora-art-tools}
sheet() { # hero kind seed reference
  ls "$T/$1-originals/" | grep -q -- "-$3.png$" || HERO=$1 tools/art/sheet.sh "$2" "$3" "$T/$1-originals" "$T/$1-originals/$4" 2>&1 | grep -E "saved|rror"
}
pose() { # drawing words [seed] [reference]. Kai's approved short-hair side view is the reference; his red lock is put on afterwards, so it always sits on the same tuft.
  [ -f "$T/kai-pilot/$1.png" ] || tools/art/redraw.sh "$T/kai-poses/kai_karate_$1.png" "$T/${4:-kai-short/finished/side-plain.png}" "${3:-301}" "$T/kai-pilot/$1.png" "$2 The fighter has exactly two hands; a hand hidden in image 1 stays hidden. Short tousled black hair, forehead and eyebrows visible, all black, no red streaks." 2>&1 | grep -E "saved|rror"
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
pose idle_01 "Calm focused face, mouth closed, guard up, fists clenched." # The other five are made from it (pack.mjs).
for i in 01 02 03 06 07; do pose kaLead_$i "Mouth closed, focused eyes. The rear arm stays behind the back."; done
# The arm stays out while the punch recovers: the same drawing, so nothing flickers.
for i in 04 05; do [ -f "$T/kai-pilot/kaLead_$i.png" ] || cp "$T/kai-pilot/kaLead_03.png" "$T/kai-pilot/kaLead_$i.png"; done
for i in 01 02 03 05 06 07; do pose kaRound_$i "Fierce focused face, fists clenched."; done
pose kaRound_04 "High kick with the front leg stretched out to the right, mouth open in a shout. The near arm hangs down along the body as in image 1."
# "Walking" in the words changes the pose, so they only describe the face and fists.
for i in 01 02 03 04 05 06 07 08; do pose walk_$i "Focused face, mouth closed, fists clenched."; done
[ "${1:-}" = first ] || tools/art/queue-karate.sh
