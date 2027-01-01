#!/bin/bash
# Dragon Wave once more, with open hands; waits for gestures.sh.
#   bash tools/art/gestures-wave.sh   guides: tools/art/state-poses.mjs; stops at ~/zaikora-art-tools/stop-drawing
T=~/zaikora-art-tools; cd "$(dirname "$0")/../.." || exit 1; mkdir -p $T/kai-cands4; G=$T/kai-poses-gestures
base="Seen from the side, facing right. Exactly two arms, two hands, two legs and two feet, nothing else. Dark grey trousers with thin gold vine marks, black boots with red laces, long red sash, black sleeveless jacket with gold edges, pointed collar and red front. Short tousled black hair, forehead and eyebrows visible, all black, no red streaks."
while pgrep -f 'bash tools/art/gestures.sh' > /dev/null; do sleep 5; done
one() { # name words
  for s in $SEEDS; do
    [ -f $T/stop-drawing ] && exit 0
    [ "$(df -m / | tail -1 | awk '{print $4}')" -lt 1500 ] && { echo "disk low"; exit 1; }
    while pgrep -f "^/bin/bash tools/art/(portraits|queue|sheet)" > /dev/null; do sleep 20; done
    [ -f $T/kai-cands4/$1-$s.png ] || tools/art/redraw.sh $G/$1.png $T/kai-tries/bust.png $s $T/kai-cands4/$1-$s.png "$2 $base" 2>&1 | grep -E "saved|rror"; done; }
SEEDS="381 382 383"
one wave_02 "Double open palm strike: both arms thrust straight out forward side by side at chest height, both hands open flat palms with straight fingers pointing up, the heels of both hands pushing forward together, not fists. Deep forward lunge, rear leg stretched straight back. Shouting. No light, no fire, no glow."
one wave_01 "Winding up a double palm strike: both arms bent and drawn back together to the rear hip, both hands open and cupped, one above the other beside the waist, not fists, no hand in front of the body. Crouching low, rear knee near the ground, leaning back. Teeth clenched. No light, no fire, no glow."
echo done
