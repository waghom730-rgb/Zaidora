#!/bin/bash
# Hero model sheet options, drawn on this Mac by FLUX.2 [klein] 4B (Apache 2.0) through mflux (MIT).
# CONCEPT ART ONLY: a person must approve and correct a sheet before any sprite is drawn from it.
#   HERO=kai|mira|ren tools/art/sheet.sh <turnaround|faces|hands|front|side|back|fix|edit:CHANGE|face:MOOD|hand:SHAPE> <seed> <output folder> <reference.png>...
# Tool folder: ZAIKORA_ART_TOOLS (default ~/zaikora-art-tools), holding env/ and klein4b-4bit/.
set -euo pipefail
kind=$1 seed=$2 out=$3; shift 3
tools=${ZAIKORA_ART_TOOLS:-$HOME/zaikora-art-tools}
hero=${HERO:-kai}
case $hero in
  kai) stance="karate fighting stance, left leg bent forward, right leg stretched behind, front fist raised at chin height, rear fist at the hip, both fists clearly drawn"
    him=his; person="young man"; scar=", one small crossed scar only on the cheek at the left side of the picture, the other cheek clean"
    head="spiky black hair with red streaks, brown eyes, tall black collar with gold edge"
    who="the same young man as in the reference pictures: spiky black hair with red streaks, brown eyes, crossed scar on the cheek, sleeveless black martial arts jacket with gold edging and tall pointed black and gold collar, red front panel with a gold button, wide red cloth belt with a gold disc and hanging red sash ends, loose charcoal trousers with gold flame lines, red and black laced shin wraps, black shoes, black forearm guards, white cloth hand wraps" ;;
  mira) stance="deep wide Kalaripayattu stance, low hips, front knee bent, back leg long behind, front open hand reaching forward, rear open hand by the ribs"
    him=her; person="young adult woman"; scar=""
    head="black hair with straight fringe, high ponytail with violet tips, pink blossom hairpin, gold earrings, red-brown eyes, high black collar with gold edge"
    who="the same athletic young adult woman as in the reference pictures: black hair with straight fringe and a very long high ponytail fading to violet tips, pink cherry blossom hairpin, gold earrings, red-brown eyes, high black collar with gold edge, sleeveless white wrap top with one black and gold strap crossing the chest, separate white flared elbow sleeves held by black and gold armbands, black forearm guards with gold lines, red rope belt with a gold medallion, a violet hip cloth with pink blossoms on one side and a short white hip cloth on the other, long loose black trousers with gold swirl lines, black shin wraps with gold cords, black shoes" ;;
  ren) stance="light Capoeira guard, knees bent low, one leg stepping far behind, front open hand raised in front of the chin, rear arm swung out behind the body with an open hand, both arms fully visible and not touching each other, one teal scarf with exactly two tails flowing behind"
    him=his; person="young man"; scar=""
    head="spiky navy blue hair with teal streaks, teal eyes, teal scarf around the neck"
    who="the same young man as in the reference pictures: spiky navy blue hair with teal streaks, teal eyes, teal scarf wrapped around the neck with two long tails flowing behind, sleeveless navy jacket with a white cloth front panel and a small gold compass emblem on the chest, rounded navy shoulder guards with white edging, gold armbands, navy forearm guards with gold edges, white hand wraps, grey cloth belt with a round gold compass buckle and a small brown leather pouch, navy coat tails with white wave pattern, plain charcoal trousers, dark shin wraps with teal stripes, black shoes" ;;
  *) echo "unknown hero: $hero" >&2; exit 1 ;;
esac
style="Professional hand-drawn 2D anime fighting game art, confident clean black ink outlines of varied width, crisp two-tone cel shading, flat even light, athletic adult proportions, plain light grey background. No text, no effects, no 3D render, no gradients."
w=1024 h=768
case $kind in
  turnaround) ask="Character turnaround model sheet of $who. Exactly three full-body standing figures side by side at the same height, feet on one shared floor line: left figure seen from the front, middle figure seen exactly from the side, right figure seen from behind showing the back of the costume and hair. Arms relaxed slightly away from the body, open hands with five fingers. Same costume in every view." ;;
  faces) ask="Facial expression sheet of $who. Six head and shoulders drawings in a neat grid, two rows of three, same face and same hair each time: neutral, angry, determined, hurt with one eye closed, happy smile, surprised." ;;
  hands) ask="Hand study sheet for $who. Six separate drawings of one hand and forearm with black forearm guard and white cloth wrap, bare fingers clearly visible: closed fist from the side, closed fist from the front, open palm, flat hand pressed on the floor, relaxed hand, bladed knife hand. Correct anatomy, four fingers and one thumb." ;;
  front) ask="Redraw the $person of the reference, same face, hair and costume$scar, in a new pose: $stance. Body turned three-quarters towards the right side of the picture, looking right. Whole body visible from hair to shoes." ; w=768 h=1024 ;;
  side|back) [ $kind = side ] && turn="seen exactly from the side in strict profile, facing the right side of the picture, only one eye visible" || turn="seen exactly from behind, face not visible, one single ponytail hanging down the middle of the back"
    ask="Redraw the $person of the reference standing upright, $turn. Same hair, same costume, same colours, same height in the picture, arms relaxed slightly away from the body, open hands with five fingers. One figure only, whole body from hair to shoes." ; w=512 h=1024 ;;
  fix) ask="Keep this character turnaround exactly the same: same poses, faces, costume, lines and colours. Change only these details. Front view: the cheek on the right side of the picture is clean smooth skin with no scar; keep the single crossed scar on the other cheek. Back view: add thin red streaks through the black hair. All views: the jacket collar has long sharp pointed tips." ;;
  face:*) ask="Extreme close-up portrait, the head fills the whole picture, cropped at the neck. The same $person as the reference: $head$scar. Change only $him expression to: ${kind#face:}." ; w=640 h=640 ;;
  hand:*) ask="One single drawing of a hand and forearm, wearing a black forearm guard and a white cloth wrap around the palm and wrist like the reference, bare fingers. Pose: ${kind#hand:}. Correct anatomy: exactly four fingers and one thumb. Nothing else in the picture." ; w=640 h=640 ;;
  edit:*) ask="Keep this picture exactly the same: same figures, poses, faces, hair, costume, lines, colours and background. Change only this: ${kind#edit:}"
    IFS=, read -r w h < <(ffprobe -v error -show_entries stream=width,height -of csv=p=0 "$1") ;;
  *) echo "unknown sheet: $kind" >&2; exit 1 ;;
esac
mkdir -p "$out"
HF_HUB_OFFLINE=1 "$tools/env/bin/mflux-generate-flux2-edit" --model "$tools/klein4b-4bit" --base-model flux2-klein-4b \
  --image-paths "$@" --prompt "$ask $style" --seed "$seed" --steps 4 --width $w --height $h --low-ram \
  --output "$out/$hero-$(echo "$kind" | tr -cs "a-zA-Z0-9\n" "-" | cut -c1-24)-$seed.png"
