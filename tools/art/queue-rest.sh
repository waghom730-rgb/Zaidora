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
  # A full disk cuts off everybody's files: memory swap grows while drawing.
  [ "$(df -m "$HOME" | awk 'NR==2 {print $4}')" -lt 1500 ] && { echo "$1 left for later: less than 1.5 GB free"; return 0; }
  [ -f "$T/kai-pilot/$1.png" ] || tools/art/redraw.sh "$T/kai-poses/kai_karate_$1.png" "$T/kai-pilot/$2.png" "${SEED:-301}" "$T/kai-pilot/$1.png" "$3 Exactly two arms, two hands, two legs and two feet. Dark grey trousers with thin gold vine marks, black boots with red laces, long red sash. Short tousled black hair, forehead and eyebrows visible, all black, no red streaks." 2>&1 | grep -E "saved|rror"
}
same() { wanted "$1" || return 0; [ -f "$T/kai-pilot/$1.png" ] || { [ -f "$T/kai-pilot/$2.png" ] && cp "$T/kai-pilot/$2.png" "$T/kai-pilot/$1.png"; }; }
# Any whole body as reference gets its limbs copied into the picture; a head and shoulders (bust) has none to copy.
calm="Focused face, mouth closed, fists clenched." hurt="Face in pain, eyes squeezed shut, teeth clenched."
pose block_01 hitBody_01 "$calm Blocking a blow to the head: standing upright, both forearms held upright close together in front of the face like a shield."
pose hitBody_01 kaReverse_05 "$hurt Hit in the belly: bent forward, head down, both forearms in front of the belly."
pose crouch_01 ../kai-tries/bust "$calm Eyes open. Half crouch with bent knees, body leaning forward, one fist raised in front of the chin."
pose dash_02 kaFront_05 "$calm A long running stride: front leg reaching far forward, back leg stretched out behind, both feet off the ground."
pose hitHigh_01 ../kai-tries/bust "$hurt Hit in the face: the whole upper body and head thrown far back to the left, chin up, arms hanging loose. Both feet on the ground."
pose jump_02 ../kai-tries/bust "$calm Jumping straight up: both knees pulled up in front of the belly, both feet tucked under him, high off the ground."
pose land_01 ../kai-tries/bust "$calm Eyes open. Landing in a deep squat on bent knees, upper body upright, one fist raised in front of the chin."
pose jump_01 ../kai-tries/bust "$calm Rising in a jump, body upright, both legs hanging down loosely, feet off the ground."
pose flip_02 ../kai-tries/bust "$calm Curled up in a somersault: back rounded, both knees pulled to the chest, feet tucked under."
pose dash_03 ../kai-tries/bust "$calm The end of a running stride: front foot under the body, back foot lifted behind."
pose backdash_02 ../kai-tries/bust "$calm Hopping backwards: upper body leaning back, both knees bent, both feet off the ground, one fist raised in front of the chin."
pose hitBody_02 hitBody_01 "$hurt Straightening up again, both forearms in front of the belly."
pose hitHeavy_01 ../kai-tries/bust "$hurt Hit very hard: the whole upper body bent far back to the left, face to the sky, both arms hanging down behind him. Both feet on the ground."
pose hitHigh_02 ../kai-tries/bust "$hurt Leaning back a little, recovering, one fist in front of the chest."
pose parry_01 ../kai-tries/bust "Fierce face, mouth open in a shout. The near arm sweeps up and forward, knocking a blow aside."
# Poses that are nearly the same share a drawing.
same crouch_02 lowKick_01; same prejump_01 crouch_01; same dash_01 crouch_01; same backdash_03 crouch_01; same backdash_01 land_01
same jump_03 jump_01; same flip_01 jump_01; same blockstun_01 block_01; same hitHeavy_02 hitHigh_02
