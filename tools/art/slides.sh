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
    # The lamp has gone out: only the glass panes are bright enough to be touched.
    lighthouse) k='(1-0.82*clip((r(X,Y)-25)/70,0,1)*between(X,917,975)*between(Y,109,166))'
      f="[0]format=gbrp,geq=r='r(X,Y)*$k':g='g(X,Y)*$k+(1-$k)*18':b='b(X,Y)*$k+(1-$k)*34'" ;;
    # Specks left of the people the tool had put on the cliff.
    road) f="[0]delogo=x=322:y=628:w=20:h=18,delogo=x=364:y=634:w=12:h=12,delogo=x=434:y=630:w=18:h=20,delogo=x=476:y=632:w=26:h=20" ;;
    seals|chamber) f="[0]$CAPTION" ;;
    *) f="[0]null" ;;
  esac
  ffmpeg -v error -y -i "$T/$id.png" -filter_complex "$f" "$T/clean/$id.png" && cwebp -quiet -q 88 "$T/clean/$id.png" -o "public/art/story/$id.webp" && echo "$id: $(($(stat -f %z public/art/story/$id.webp) / 1024)) KB"
done
