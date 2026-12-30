#!/bin/bash
# The rest of Kai's Karate moves, drawn over the game's own poses. Finished pictures are skipped. ROUGH ART: check every one.
cd "$(dirname "$0")/../.."
T=${ZAIKORA_ART_TOOLS:-$HOME/zaikora-art-tools}
pose() { # drawing words
  [ -f "$T/kai-pilot/$1.png" ] || tools/art/redraw.sh "$T/kai-poses/kai_karate_$1.png" "$T/kai-short/finished/side-plain.png" "${SEED:-301}" "$T/kai-pilot/$1.png" "$2 Exactly two arms, two hands, two legs and two feet; a hand hidden in image 1 stays hidden. Short tousled black hair, forehead and eyebrows visible, all black, no red streaks." 2>&1 | grep -E "saved|rror"
}
same() { [ -f "$T/kai-pilot/$1.png" ] || { [ -f "$T/kai-pilot/$2.png" ] && cp "$T/kai-pilot/$2.png" "$T/kai-pilot/$1.png"; }; }
calm="Focused face, mouth closed, fists clenched." shout="Fierce face, mouth open in a shout, fists clenched."
for i in 01 02 05; do pose kaReverse_$i "$calm"; done; pose kaReverse_03 "$shout"
for i in 01 02 05 06 07 08; do pose kaFront_$i "$calm"; done; pose kaFront_04 "$shout The front leg is stretched straight forward in a kick."
for i in 01 02 06 07 08; do pose kaLunge_$i "$calm"; done; pose kaLunge_04 "$shout"
for i in 01 02 03 06; do pose kaDragon_$i "$calm"; done; for i in 04 05; do pose kaDragon_$i "$shout Deep lunge, back leg stretched far behind."; done
for i in 01 02 05 06 07; do pose kaSide_$i "$calm"; done; pose kaSide_04 "$shout The body leans back and the front leg is stretched straight forward in a side kick."
for i in 01 02 05 06; do pose lowKick_$i "$calm Crouching low."; done; for i in 03 04; do pose lowKick_$i "$shout Crouching low, the front leg stretched forward along the floor."; done
# Poses that match to a pixel or two share a drawing, so nothing flickers.
same kaReverse_04 kaReverse_03; same kaReverse_06 kaLunge_07; same kaReverse_07 kaLunge_08
same kaFront_03 kaFront_02; same kaLunge_03 kaLunge_02; same kaLunge_05 kaLunge_04; same kaSide_03 kaSide_02
same kaDragon_07 kaLunge_07; same kaDragon_08 kaLunge_08
for i in 01 02 03 04 05 06 07 08; do same kaBreaker_$i kaDragon_$i; done
