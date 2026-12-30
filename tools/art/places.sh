#!/bin/bash
# Puts checked backgrounds in the game: tools/art/places.sh dojo road_china ...   Look at every picture first.
cd "$(dirname "$0")/../.."
T=${ZAIKORA_ART_TOOLS:-$HOME/zaikora-art-tools}/world/new/places
mkdir -p public/art/places
for id in "$@"; do cwebp -quiet -q 86 "$T/$id.png" -o "public/art/places/$id.webp" || exit 1; done
{ sed '/^export/,$d' src/arena/painted.ts
  echo "export const PAINTED_PLACES: readonly string[] = ["
  ls public/art/places | sed "s/.webp$//;s/^road_/road:/;s/.*/  '&',/"
  echo "];"; } > src/arena/painted.tmp && mv src/arena/painted.tmp src/arena/painted.ts
du -sh public/art/places | cut -f1
