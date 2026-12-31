#!/bin/bash
# Kai's guard, jump, crouch, dash and being hit, drawn over the game's own poses (tools/art/pilot-poses.mjs). Finished pictures
# are skipped. ROUGH ART: check every one.     tools/art/queue-rest.sh [only these]
cd "$(dirname "$0")/../.."
T=${ZAIKORA_ART_TOOLS:-$HOME/zaikora-art-tools}
only=" $* "
wanted() { [ "$only" = "  " ] || [[ "$only" == *" $1 "* ]]; }
pose() { # drawing, finished drawing with similar arms, words
  wanted "$1" || return 0
  [ -f "$T/stop-drawing" ] && { echo "$1 left for later: $T/stop-drawing exists"; return 0; }
  [ -f "$T/kai-pilot/$1.png" ] || tools/art/redraw.sh "$T/kai-poses/kai_karate_$1.png" "$T/kai-pilot/$2.png" "${SEED:-301}" "$T/kai-pilot/$1.png" "$3 Exactly two arms, two hands, two legs and two feet. Short tousled black hair, forehead and eyebrows visible, all black, no red streaks." 2>&1 | grep -E "saved|rror"
}
same() { wanted "$1" || return 0; [ -f "$T/kai-pilot/$1.png" ] || { [ -f "$T/kai-pilot/$2.png" ] && cp "$T/kai-pilot/$2.png" "$T/kai-pilot/$1.png"; }; }
calm="Focused face, mouth closed, fists clenched." hurt="Face in pain, eyes squeezed shut, teeth clenched."
pose block_01 idle_01 "$calm Blocking: the near forearm is held upright in front of the face."
pose hitBody_01 kaReverse_05 "$hurt Hit in the belly: bent forward, head down, both forearms in front of the belly."
pose crouch_01 idle_01 "$calm Knees bent, body low and leaning forward."
pose dash_02 kaFront_05 "$calm A long running stride: front leg reaching far forward, back leg stretched out behind, both feet off the ground."
pose hitHigh_01 kaSide_04 "$hurt Hit in the face: head and upper body thrown back, arms hanging loose behind him."
pose jump_02 kaSide_01 "$calm Jumping: both knees pulled up, both feet off the ground."
pose land_01 idle_01 "$calm Landing on deeply bent knees."
pose jump_01 idle_01 "$calm Rising in a jump, legs hanging loosely."
pose flip_01 kaSide_01 "$calm Curled up for a somersault: both knees at the chest."
pose dash_03 kaFront_06 "$calm Running step, back foot off the ground."
pose backdash_02 kaSide_01 "$calm Hopping backwards, both knees bent, both feet off the ground."
pose hitBody_02 kaReverse_05 "$hurt Straightening up, forearms in front of the belly."
pose hitHeavy_01 kaSide_04 "$hurt Hit very hard: upper body bent far back, face to the sky, arms hanging behind him."
pose hitHigh_02 idle_01 "$hurt Leaning back, recovering, one fist in front of the chest."
pose parry_01 kaLead_03 "Fierce face, mouth open in a shout. The near arm sweeps up and forward, knocking a blow aside."
# Poses that are nearly the same share a drawing.
same crouch_02 lowKick_01; same prejump_01 crouch_01; same dash_01 crouch_01; same backdash_03 crouch_01; same backdash_01 land_01
same jump_03 jump_01; same blockstun_01 block_01; same hitHeavy_02 hitHigh_02
