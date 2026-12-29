#!/bin/bash
# The corrections agreed when Mira's and Ren's looks were approved. Finished pictures are skipped.
cd "$(dirname "$0")/../.."
T=${ZAIKORA_ART_TOOLS:-$HOME/zaikora-art-tools}
draw() { # hero kind seed reference
  ls "$T/$1-originals/" | grep -q -- "-$3.png$" || HERO=$1 tools/art/sheet.sh "$2" "$3" "$T/$1-originals" "$T/$4" 2>&1 | grep -E "saved|rror"
}
draw ren front 232 ren-originals/ren-front.png
draw ren "edit:remove the small brown leather pouches at the hips of the left figure and the right figure; the middle figure keeps the one pouch." 251 ren-chosen/turnaround.png
draw mira "edit:the flared elbow sleeves are solid opaque pure white cloth from the armband down to the wrist, with a clear black outline and light grey folds, no skin showing through." 151 mira-chosen/turnaround.png
draw mira "edit:the flared elbow sleeves are solid opaque pure white cloth from the armband down to the wrist, and a pink cherry blossom hairpin sits at the base of the ponytail." 152 mira-chosen/stance.png
draw mira "face:hurt, wincing, her left eye open and her right eye squeezed shut, gritted teeth" 153 mira-originals/mira-head.png
