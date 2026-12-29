#!/bin/bash
# Redraws backgrounds, story slides and characters over the guides from export-world.mjs, one at a time. Finished pictures are skipped.
#   tools/art/world.sh place:dojo person:kaen panel:seals ...      (no names = everything)
cd "$(dirname "$0")/../.."
T=${ZAIKORA_ART_TOOLS:-$HOME/zaikora-art-tools}
mkdir -p "$T/world/new/places" "$T/world/new/people" "$T/world/new/panels"
[ $# -gt 0 ] || set -- $(cd "$T/world" && ls places | sed 's/^/place:/;s/.png$//'; cd "$T/world" && ls people | sed 's/^/person:/;s/.png$//')
flux() { # output seed width height prompt reference
  HF_HUB_OFFLINE=1 "$T/env/bin/mflux-generate-flux2-edit" --model "$T/klein4b-4bit" --base-model flux2-klein-4b --image-paths "$6" \
    --prompt "$5" --seed "$2" --steps 4 --width "$3" --height "$4" --low-ram --output "$1" 2>&1 | grep -E "saved|rror"
}
# What each story slide has to say.
panel_words() {
  case $1 in
    seals) echo "A vast ancient hall of dark pillars. Thirty carved stone discs float in one great ring, each glowing softly in its own colour, around a radiant golden heart of light in the middle: the First Pulse. Awe and harmony." ;;
    crack) echo "The same vast dark hall, the light gone out. Thirty carved stone discs in one great ring have turned grey and dead. The nearest disc in the front centre is cracked, with red light glowing through the cracks. A cold shadow falls from above. Dread." ;;
    order) echo "A dark red sanctuary. Five hooded figures in long black robes, faces lost in shadow with faint red eyes, the tallest in front, stand before a huge sealed stone gate with a glowing red ring and a thin line of light down its middle. Menace." ;;
    chamber) echo "A hidden stone chamber under an old shrine, blue-grey, one shaft of pale light with dust. Three large round stone reliefs hang on the wall exactly where they are now: nested squares on the left, a spiral in the middle, three waves on the right. Empty floor in front." ;;
    road) echo "Sunset over endless layered mountains. One pale winding road leads from the dark cliff in front far into the distance. Nobody in the picture, the cliff is empty. Hope and a long journey." ;;
    north) echo "A snowy northern night with a full moon. A stone fortress on a black rock, one warm lit barred window high in the tower with the small silhouette of a person behind it, two guards on the walls. Lonely and cold." ;;
    river) echo "Dusk over a wide calm river with terraced hills. Hundreds of small floating lanterns glow on the water, one long narrow boat. On the wooden jetty at the left two young men sit side by side seen from behind: one with spiky black hair and a red scarf, one with navy hair and a teal scarf. Peace and friendship." ;;
    lighthouse) echo "A stormy moonlit night at sea. A red and white striped lighthouse on a black rock, its lamp dark, one lone cloaked silhouette at its foot, waves breaking, a small fishing boat far out. Unease." ;;
    camp) echo "A forest clearing at night under countless stars. Three friends sit around one campfire, lit warm orange: at the left a young man with spiky black hair and a red scarf; at the right a young man with navy hair and a teal scarf, and next to him a young woman with a black ponytail in a white top. Warmth and trust." ;;
  esac
}
# Who each person is, for those the guide alone doesn't describe well enough.
person_words() {
  case $1 in
    kaen) echo "a hot-tempered young man with wild flame-like hair, dark red at the roots and bright orange at the tips, falling over a white headband with a red stone and two loose ends, golden eyes, sleeveless torn red karate jacket open over the chest with cream edging, black belt, a skirt hem with a painted flame pattern, red trousers, white wraps on wrists and ankles, bare feet" ;;
    yoru) echo "a cold silent young man with silver-white hair and one long thin tied tail, violet eyes, dark cloth mask over nose and mouth, long violet scarf flowing behind, midnight blue ninja jacket with light blue edging, bright light blue sash, dark blue trousers, wrapped shins, dark split-toe boots, dark gloves" ;;
    devran) echo "a calm weathered martial arts teacher of about sixty with brown skin, dark hair greying at the temples tied in a small topknot, short grey beard, kind tired eyes with wrinkles, plain faded blue wrap jacket with rolled wide sleeves, cream cloth belt, loose dark grey trousers, bare feet" ;;
    stranger) echo "a mysterious fighter whose face is fully hidden by a pale bone-coloured mask with one vertical red line, deep dark red hood and torn short dark red cape, dark grey layered coat with torn tails, brown leather straps and belt, brown bracers, black gloves, wrapped shins, black boots, low forward stance" ;;
    foe_china) echo "a proud young adult woman, a Sanda champion, black hair with straight fringe and a high ponytail with red tips, pink blossom hairpin, gold earrings, high-collared red sleeveless top with gold edging, black and gold arm guards, black sash with a gold medallion, dark red hip cloth with pink blossoms, long black trousers with gold swirl lines, black shoes" ;;
  esac
}
for item in "$@"; do
  kind=${item%%:*} name=${item#*:}
  if [ "$kind" = place ]; then
    out="$T/world/new/places/$name.png"; [ -f "$out" ] && continue
    flux "$out" "${SEED:-401}" 1280 720 "Repaint this picture as a finished background painting for a 2D anime fighting game: rich hand-painted anime film scenery, detailed natural materials, real depth and atmosphere, beautiful light. Keep the same place, the same landmarks in the same positions, the same time of day and colours, the same straight side-on camera. Keep the wide flat empty floor across the bottom quarter with its top edge at exactly the same height. Nobody in the picture, no text, no writing, no watermark. ${WORDS:-}" "$T/world/places/$name.png"
  elif [ "$kind" = panel ]; then
    out="$T/world/new/panels/$name.png"; [ -f "$out" ] && continue
    flux "$out" "${SEED:-401}" 1280 720 "Repaint this simple picture as a finished cinematic key frame from a hand-painted 2D anime film: real depth, detailed painted scenery, dramatic light, atmosphere, natural human figures with clear shapes. Keep the same composition with everything in the same place. The bottom quarter is plain dark ground without details. $(panel_words "$name") No text, no letters, no writing, no border." "$T/world/panels/$name.png"
  else
    out="$T/world/new/people/$name.png"; [ -f "$out" ] && continue
    guide=$(mktemp -d)/pose.png
    ffmpeg -v error -y -f lavfi -i color=0xd0d2d6:s=620x560 -i "$T/world/people/$name.png" -filter_complex "[0][1]overlay=shortest=1,crop=360:480:130:15,scale=768:1024:flags=lanczos" -frames:v 1 "$guide"
    who=$(person_words "$name")
    flux "$out" "${SEED:-401}" 768 1024 "Redraw the person of the reference as a new finished drawing: ${who:-the same person, same age, face, skin colour, hair, headwear and costume}. In a natural fighting stance like the reference. Body turned three-quarters towards the right side of the picture, looking right, both fists clearly drawn. Whole body visible from hair to feet. Professional hand-drawn 2D anime fighting game art, confident clean black ink outlines of varied width, crisp two-tone cel shading, flat even light, athletic adult proportions, detailed cloth with real folds, plain light grey background. Exactly two arms and two hands. No text, no effects, no 3D render, no gradients. ${WORDS:-}" "$guide"
  fi
done
