#!/bin/bash
# Draws Kai's abilities, changing art, greeting and fusion poses, one picture at a time; what is there already is left alone.
#   bash tools/art/gestures.sh        guides: tools/art/state-poses.mjs; stops at ~/zaikora-art-tools/stop-drawing
T=~/zaikora-art-tools; cd "$(dirname "$0")/../.." || exit 1; mkdir -p $T/kai-cands4; G=$T/kai-poses-gestures
base="Seen from the side, facing right. Exactly two arms, two hands, two legs and two feet, nothing else. Dark grey trousers with thin gold vine marks, black boots with red laces, long red sash, black sleeveless jacket with gold edges, pointed collar and red front. Short tousled black hair, forehead and eyebrows visible, all black, no red streaks."
one() { # name words
  for s in $SEEDS; do
    [ -f $T/stop-drawing ] && exit 0
    [ "$(df -m / | tail -1 | awk '{print $4}')" -lt 1500 ] && { echo "disk low"; exit 1; }
    while pgrep -f "^/bin/bash tools/art/(portraits|queue|sheet)" > /dev/null; do sleep 20; done
    [ -f $T/kai-cands4/$1-$s.png ] || tools/art/redraw.sh $G/$1.png $T/kai-tries/bust.png $s $T/kai-cands4/$1-$s.png "$2 $base" 2>&1 | grep -E "saved|rror"; done; }
SEEDS="371 372"
one pulse_02 "Leaping uppercut: rising off the ground, far fist punched straight up above the head, near fist pulled down beside the hip, front knee lifted, rear leg straight below. Shouting."
one iron_01 "Standing firm, legs apart, both forearms crossed in front of the chest, both fists closed, head lowered, eyes fierce. Mouth closed."
one iron_02 "Standing firm in a wide strong stance, knees bent, both fists pulled down hard to the belt, one on each side of the waist, chest out. Teeth clenched."
one wave_01 "Gathering strength: crouching low, leaning slightly back, both hands drawn back together beside the rear hip, open palms facing each other as if holding a ball between them. Teeth clenched. No light, no fire, no glow."
one wave_02 "Deep forward lunge, both arms thrust straight out in front at chest height, both hands open with the palms pushing forward, rear leg stretched straight back. Shouting. No light, no fire, no glow."
one coil_01 "Exploding forward out of a low crouch into one long straight punch: far arm thrust forward and slightly up, near arm swept down behind the hip, front knee deeply bent, rear leg stretched straight back. Shouting."
one wheel_02 "High whirling kick in the air, one kicking leg only: one leg swung up straight in front to head height, the other leg hanging down below with a bent knee, upper body leaning back, far arm stretched out behind, near arm in front of the belly. Shouting."
one heal_01 "Small in the picture, low: kneeling on the rear knee, front foot flat on the ground, near forearm resting on the front knee, far fist on the ground, head bowed, eyes closed, breathing out. Calm, mouth closed."
one heal_02 "Small in the picture, low: kneeling on the rear knee, front foot flat on the ground, near forearm resting on the front knee, upper body upright, chest lifted, head up, eyes closed, breathing in. Calm, mouth closed."
one switch_01 "Changing stance: light on his feet, knees bent, near forearm held across the belly, far fist behind the hip, looking ahead. Mouth closed."
one intro_01 "Standing upright with feet together, both fists pressed together in front of the chest, greeting his opponent. Calm, mouth closed."
one intro_02 "Standing, front foot lifted for a short step forward, near fist raised in front of the face, far fist drawn back to the hip. Mouth closed."
one intro_03 "Standing ready, knees slightly bent, far fist punched forward at chest height, near fist held up in front of the chin. Confident look, mouth closed."
echo done
