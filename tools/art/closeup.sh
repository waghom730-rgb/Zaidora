#!/bin/bash
# The ultimate's close-up of Kai, drawn large: his coil_01 drawing, head and front fist only, redrawn with detail.
#   bash tools/art/closeup.sh "391 392 393"      needs ~/zaikora-art-tools/kai-shared-finished/coil_01.png; stops at stop-drawing
T=~/zaikora-art-tools; mkdir -p $T/kai-closeup; G=$T/kai-closeup/guide.png
ffmpeg -v error -y -i $T/kai-shared-finished/coil_01.png -vf "crop=380:380:370:120,scale=768:768:flags=lanczos" -frames:v 1 $G
while pgrep -f 'bash tools/art/gestures' > /dev/null; do sleep 3; done
for s in $1; do
  [ -f $T/stop-drawing ] && exit 0
  [ "$(df -m / | tail -1 | awk '{print $4}')" -lt 1500 ] && { echo "disk low"; exit 1; }
  HF_HUB_OFFLINE=1 $T/env/bin/mflux-generate-flux2-edit --model $T/klein4b-4bit --base-model flux2-klein-4b --image-paths $G $T/kai-tries/bust.png --seed $s --steps 4 --width 1024 --height 1024 --low-ram --output $T/kai-closeup/kai-$s.png \
    --prompt "Dramatic close-up of the fighter of image 1, redrawn large and sharp in the finished style of image 2: same pose, same place, same size in the picture, facing right, shouting a battle cry, fierce eyes, one fist punching forward on the right. Short tousled black hair with one single red lock at the front, forehead and eyebrows visible. One small crossed scar on the cheek. Black sleeveless jacket with gold edges and pointed collar, red front, black forearm wrap, white cloth around the wrist and palm, real clenched fist with bare knuckles. Professional hand-drawn 2D anime fighting game key art, clean black ink outlines, crisp cel shading, plain flat light grey background, no effects, no text." 2>&1 | grep -E "saved|rror"
done; echo done
