#!/bin/bash
# The rest of Kai's Karate moves, drawn over the game's own poses. Finished pictures are skipped. ROUGH ART: check every one.
#   tools/art/queue-karate.sh [only these, e.g. kaReverse_03]
cd "$(dirname "$0")/../.."
T=${ZAIKORA_ART_TOOLS:-$HOME/zaikora-art-tools}
only=" $* "
wanted() { [ "$only" = "  " ] || [[ "$only" == *" $1 "* ]]; }
pose() { # drawing words [finished drawing with the same arms, instead of the plain side view]
  wanted "$1" || return 0
  [ -f "$T/stop-drawing" ] && { echo "$1 left for later: $T/stop-drawing exists"; return 0; }
  [ -f "$T/kai-pilot/$1.png" ] || tools/art/redraw.sh "$T/kai-poses/kai_karate_$1.png" "${3:-$T/kai-short/finished/side-plain.png}" "${SEED:-301}" "$T/kai-pilot/$1.png" "$2 Exactly two arms, two hands, two legs and two feet; a hand hidden in image 1 stays hidden. Short tousled black hair, forehead and eyebrows visible, all black, no red streaks." 2>&1 | grep -E "saved|rror"
}
same() { wanted "$1" || return 0; [ -f "$T/kai-pilot/$1.png" ] || { [ -f "$T/kai-pilot/$2.png" ] && cp "$T/kai-pilot/$2.png" "$T/kai-pilot/$1.png"; }; }
calm="Focused face, mouth closed, fists clenched." shout="Fierce face, mouth open in a shout, fists clenched."
# Keep the words short: long descriptions of the arms made extra arms appear. What works for the punches is a reference that
# already has the right arms: kaReverse_01 for the wind-ups, kaReverse_03 (joined by tools/art/kai-punches.py) for the strikes.
for i in 01 02 05; do pose kaReverse_$i "$calm"; done
for i in 01 02 05 06; do pose kaFront_$i "$calm"; done; pose kaFront_04 "$shout The front leg is stretched straight forward in a kick."
up="$T/kai-pilot/kaReverse_01.png" strike="$T/kai-pilot/kaReverse_03.png"
for m in kaDragon_01 kaDragon_02 kaDragon_03 kaLunge_01 kaLunge_02; do pose $m "$calm" "$up"; done
for m in kaLunge_04 kaDragon_04 kaDragon_05; do pose $m "$shout" "$strike"; done; for m in kaLunge_06 kaDragon_06; do pose $m "$calm" "$strike"; done
for i in 01 02 05 06; do pose kaSide_$i "$calm"; done; pose kaSide_04 "$shout The front leg is stretched straight forward in a side kick."
low="Crouching very low with folded legs, hips close to the ground, body leaning forward, head in the lower half of the picture."  # without it he stands up
for i in 01 02 05 06; do pose lowKick_$i "$low $calm"; done; for i in 03 04; do pose lowKick_$i "$low $shout The front leg is stretched forward low above the floor."; done
# The end of every standing move is the guard itself (tools/art/kai-finish.py puts the guard's upper body on it).
for m in kaReverse_06 kaReverse_07 kaFront_07 kaFront_08 kaLunge_07 kaLunge_08 kaDragon_07 kaDragon_08 kaSide_07; do same $m idle_01; done
# Poses that match to a pixel or two share a drawing, so nothing flickers.
same kaReverse_04 kaReverse_03; same kaFront_03 kaFront_02; same kaLunge_03 kaLunge_02; same kaLunge_05 kaLunge_04; same kaSide_03 kaSide_02
for i in 01 02 03 04 05 06 07 08; do same kaBreaker_$i kaDragon_$i; done
