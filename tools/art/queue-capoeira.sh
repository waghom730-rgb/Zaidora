#!/bin/bash
# Kai's Capoeira, drawn over the game's own poses (tools/art/capoeira-poses.mjs). Finished pictures are skipped.
# ROUGH ART: check every one.     tools/art/queue-capoeira.sh [only these]
cd "$(dirname "$0")/../.."
T=${ZAIKORA_ART_TOOLS:-$HOME/zaikora-art-tools}
mkdir -p "$T/kai-capoeira"
only=" $* "
pose() { # drawing, words. The reference is only his head and shoulders: a whole body gets its limbs copied into the picture.
  [ "$only" = "  " ] || [[ "$only" == *" $1 "* ]] || return 0
  [ -f "$T/stop-drawing" ] && { echo "$1 left for later: $T/stop-drawing exists"; return 0; }
  [ "$(df -m "$HOME" | awk 'NR==2 {print $4}')" -lt 1500 ] && { echo "$1 left for later: less than 1.5 GB free"; return 0; }
  [ -f "$T/kai-capoeira/$1.png" ] || tools/art/redraw.sh "$T/kai-poses-capoeira/$1.png" "$T/kai-tries/bust.png" "${SEED:-301}" "$T/kai-capoeira/$1.png" "$2 Seen from the side, facing right. Exactly two arms, two hands, two legs and two feet. Dark grey trousers with thin gold vine marks, black boots with red laces, long red sash. Short tousled black hair, forehead and eyebrows visible, all black, no red streaks." 2>&1 | grep -E "saved|rror"
}
calm="Focused face, mouth closed." shout="Fierce face, mouth open in a shout." down="Hands reach down to the floor."
# The blow of each move first, then what leads in and out of it.
pose caSlap_03 "$shout A wide slap: the near arm stretched forward with an open flat hand."
pose caCrescent_02 "$shout A high kick with the front leg stretched, arms spread for balance."
pose caArmada_04 "$shout A very high spinning kick, front leg stretched up, body leaning back, arms spread."
pose caCompass_04 "$shout Body upside down and level, one hand on the floor, the other leg stretched high up behind in a kick."
pose caSweep_03 "$calm Sitting low on the back heel, leaning back on one hand, front leg stretched along the floor."
pose caWhirl_03 "$shout Arms and legs all flung wide like a star."
pose caLongTurn_02 "$shout Flying kick: body leaning far back in the air, front leg stretched forward, back leg folded."
for i in 01 02 03 04 05; do pose idle_$i "$calm Low swaying stance on bent knees, one forearm guarding the face."; done
pose caSlap_01 "$calm The near arm swings far back."; pose caSlap_02 "$shout The near arm is wound far back, open hand."; pose caSlap_04 "$calm"
pose caCrescent_01 "$calm The near leg is lifted behind."; pose caCrescent_03 "$calm The front leg comes down."
for i in 01 02; do pose caArmada_$i "$calm"; done; pose caArmada_03 "$shout The front leg swings up, arms spread."; for i in 05 06; do pose caArmada_$i "$calm The front leg comes down."; done
pose caCompass_01 "$calm"; pose caCompass_02 "$calm Bent double, head low. $down"; pose caCompass_03 "$shout Bent double, one leg swings up behind. $down"
for i in 05 06; do pose caCompass_$i "$calm The kicking leg comes down. $down"; done
for i in 01 02; do pose caSweep_$i "$calm Crouched very low."; done; for i in 04 05; do pose caSweep_$i "$calm Sitting low on the back heel."; done
for i in 01 02 04; do pose caWhirl_$i "$calm Arms spread."; done; for i in 01 03; do pose caLongTurn_$i "$calm Arms spread."; done
