#!/bin/bash
# Cleans the finished story slides (the tool scribbles a caption at the bottom) and puts them in the game.   tools/art/slides.sh [id ...]
cd "$(dirname "$0")/../.."
T=~/zaikora-art-tools/world/new/panels
CAPTION="delogo=x=560:y=688:w=160:h=28"
mkdir -p public/art/story "$T/clean"
for id in ${*:-seals crack chamber order road river camp north lighthouse}; do
  [ -f "$T/$id.png" ] || { echo "$id: not drawn yet"; continue; }
  case $id in
    # Red spots on the floor round the cracked seal looked like blood: they become plain shadow.
    crack) f="[0]$CAPTION,format=gbrp,geq=r='if(gt(Y,485)*lt(Y,512)*gt(X,515)*lt(X,830),min(r(X,Y),g(X,Y)*0.9),r(X,Y))':g='g(X,Y)':b='b(X,Y)'" ;;
    *) f="[0]$CAPTION" ;;
  esac
  ffmpeg -v error -y -i "$T/$id.png" -filter_complex "$f" "$T/clean/$id.png" && cwebp -quiet -q 88 "$T/clean/$id.png" -o "public/art/story/$id.webp" && echo "$id: $(($(stat -f %z public/art/story/$id.webp) / 1024)) KB"
done
