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
# Who each person is and what each place shows: tools/art/words.json
words() { python3 -c 'import json,sys; print(json.load(open("tools/art/words.json"))[sys.argv[1]].get(sys.argv[2], ""))' "$1" "$2"; }
for item in "$@"; do
  kind=${item%%:*} name=${item#*:}
  if [ "$kind" = place ]; then
    out="$T/world/new/places/$name.png"; [ -f "$out" ] && continue
    around="The sky is natural for this region, weather and hour, with soft irregular clouds and no fan of light beams."
    case $name in road_judge|road_regent|road_chainmaster|road_miraTuner|road_renCollector|road_renArchive|road_iran|road_usa)
      around="This is a closed indoor room: walls to the left, right and top, a ceiling, no sky, no plants, no grass." ;; esac
    flux "$out" "${SEED:-501}" 1280 720 "Repaint this simple picture as a finished cinematic key frame from a hand-painted 2D anime film: dark ink outlines, real depth, detailed natural materials, dramatic light and deep shadows, atmosphere, rich colours. $(words places "$name") $around Turn simple shapes into real, complete buildings, trees and objects that stand on the ground; nothing floats or is cut off. Keep the same landmarks in the same positions, the same time of day and the same straight side-on camera. The floor across the bottom quarter stays wide, flat and empty, without round spots, with its top edge at exactly the same height. No people in front, no text, no letters, no writing, no border. ${WORDS:-}" "$T/world/places/$name.png"
  elif [ "$kind" = panel ]; then
    out="$T/world/new/panels/$name.png"; [ -f "$out" ] && continue
    flux "$out" "${SEED:-401}" 1280 720 "Repaint this simple picture as a finished cinematic key frame from a hand-painted 2D anime film: real depth, detailed painted scenery, dramatic light, atmosphere, natural human figures with clear shapes. Keep the same composition with everything in the same place. The bottom quarter is plain dark ground without details. $(panel_words "$name") No text, no letters, no writing, no border." "$T/world/panels/$name.png"
  else
    out="$T/world/new/people/$name.png"; [ -f "$out" ] && continue
    guide=$(mktemp -d)/pose.png
    ffmpeg -v error -y -f lavfi -i color=0xd0d2d6:s=620x560 -i "$T/world/people/$name.png" -filter_complex "[0][1]overlay=shortest=1,crop=360:480:130:15,scale=768:1024:flags=lanczos" -frames:v 1 "$guide"
    who=$(words people "$name")
    case $name in
      person_*) stance="Standing relaxed like the reference, calm friendly face, hands clearly drawn." ;;
      *) stance="In a natural fighting stance like the reference, hands clearly drawn." ;;
    esac
    flux "$out" "${SEED:-401}" 768 1024 "Redraw the person of the reference as a new finished drawing: ${who:-the same person, same age, face, skin colour, hair, headwear and costume}. $stance Body turned three-quarters towards the right side of the picture, looking right. Whole body visible from hair to feet. Professional hand-drawn 2D anime fighting game art, confident clean black ink outlines of varied width, crisp two-tone cel shading, flat even light, athletic adult proportions, detailed cloth with real folds, plain light grey background. Exactly two arms and two hands. No text, no effects, no 3D render, no gradients. ${WORDS:-}" "$guide"
  fi
done
