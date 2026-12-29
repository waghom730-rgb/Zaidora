#!/bin/bash
# Kai model sheet options, drawn on this Mac by FLUX.2 [klein] 4B (Apache 2.0) through mflux (MIT).
# CONCEPT ART ONLY: a person must approve and correct a sheet before any sprite is drawn from it.
#   tools/art/sheet.sh <turnaround|faces|hands|front|fix|face:MOOD|hand:SHAPE> <seed> <output folder> <reference.png>...
# Tool folder: ZAIKORA_ART_TOOLS (default ~/zaikora-art-tools), holding env/ and klein4b-4bit/.
set -euo pipefail
kind=$1 seed=$2 out=$3; shift 3
tools=${ZAIKORA_ART_TOOLS:-$HOME/zaikora-art-tools}
kai="the same young man as in the reference pictures: spiky black hair with red streaks, brown eyes, crossed scar on the cheek, sleeveless black martial arts jacket with gold edging and tall pointed black and gold collar, red front panel with a gold button, wide red cloth belt with a gold disc and hanging red sash ends, loose charcoal trousers with gold flame lines, red and black laced shin wraps, black shoes, black forearm guards, white cloth hand wraps"
style="Professional hand-drawn 2D anime fighting game art, confident clean black ink outlines of varied width, crisp two-tone cel shading, flat even light, athletic adult proportions, plain light grey background. No text, no effects, no 3D render, no gradients."
w=1024 h=768
case $kind in
  turnaround) ask="Character turnaround model sheet of $kai. Exactly three full-body standing figures side by side at the same height, feet on one shared floor line: left figure seen from the front, middle figure seen exactly from the side, right figure seen from behind showing the back of the jacket and hair. Arms relaxed slightly away from the body, open hands with five fingers. Same costume in every view." ;;
  faces) ask="Facial expression sheet of $kai. Six head and shoulders drawings in a neat grid, two rows of three, same face and same hair each time: neutral, angry, determined, hurt with one eye closed, happy smile, surprised." ;;
  hands) ask="Hand study sheet for $kai. Six separate drawings of one hand and forearm with black forearm guard and white cloth wrap, bare fingers clearly visible: closed fist from the side, closed fist from the front, open palm, flat hand pressed on the floor, relaxed hand, bladed knife hand. Correct anatomy, four fingers and one thumb." ;;
  front) ask="Redraw the young man of the reference, same face, hair and costume, one crossed scar only on the cheek at the left side of the picture, in a new pose: karate fighting stance, body turned three-quarters towards the right side of the picture, looking right, left leg bent forward, right leg stretched behind, front fist raised at chin height, rear fist at the hip, both fists clearly drawn. Whole body visible from hair to shoes." ; w=768 h=1024 ;;
  fix) ask="Keep this character turnaround exactly the same: same poses, faces, costume, lines and colours. Change only these details. Front view: the cheek on the right side of the picture is clean smooth skin with no scar; keep the single crossed scar on the other cheek. Back view: add thin red streaks through the black hair. All views: the jacket collar has long sharp pointed tips." ;;
  face:*) ask="Extreme close-up portrait, the head fills the whole picture, cropped at the neck. The same young man as the reference: same spiky black hair with red streaks, brown eyes, tall black collar with gold edge, one small crossed scar only on the cheek at the left side of the picture, the other cheek clean. Change only his expression to: ${kind#face:}." ; w=640 h=640 ;;
  hand:*) ask="One single drawing of a man's hand and forearm, wearing a black forearm guard and a white cloth wrap around the palm and wrist like the reference, bare fingers. Pose: ${kind#hand:}. Correct anatomy: exactly four fingers and one thumb. Nothing else in the picture." ; w=640 h=640 ;;
  *) echo "unknown sheet: $kind" >&2; exit 1 ;;
esac
mkdir -p "$out"
HF_HUB_OFFLINE=1 "$tools/env/bin/mflux-generate-flux2-edit" --model "$tools/klein4b-4bit" --base-model flux2-klein-4b \
  --image-paths "$@" --prompt "$ask $style" --seed "$seed" --steps 4 --width $w --height $h --low-ram \
  --output "$out/kai-$(echo "$kind" | tr -cs "a-zA-Z0-9\n" "-" | cut -c1-24)-$seed.png"
