#!/bin/bash
# Puts backgrounds in the game. Look at every picture first.
#   tools/art/places.sh wait dojo road_china ...      checked, waiting for the owner's approval: only shown with ?newart=1
#   tools/art/places.sh approve dojo road_china ...   the owner has said yes to these: shown to everyone
cd "$(dirname "$0")/../.."
T=${ZAIKORA_ART_TOOLS:-$HOME/zaikora-art-tools}/world/new/places
how=$1; shift
case $how in wait|approve) ;; *) echo "say wait or approve first" >&2; exit 1 ;; esac
mkdir -p public/art/places
if [ "$how" = wait ]; then
  for id in "$@"; do cwebp -quiet -q 86 "$T/$id.png" -o "public/art/places/$id.webp" || exit 1; done
fi
python3 - "$how" "$@" <<'PY'
import re, sys
how, ids = sys.argv[1], [i.replace('road_', 'road:', 1) if i.startswith('road_') else i for i in sys.argv[2:]]
path = 'src/arena/painted.ts'
text = open(path).read()
def names(which): return set(re.findall(r"'([^']+)'", re.search(which + r": readonly string\[\] = \[(.*?)\];", text, re.S)[1]))
done, waiting = names('PAINTED_PLACES'), names('WAITING_PLACES')
if how == 'approve':
    missing = [i for i in ids if i not in waiting | done]
    if missing: sys.exit(f'not waiting: {missing}')
    done |= set(ids); waiting -= set(ids)
else:
    done -= set(ids); waiting |= set(ids)
for which, group in (('PAINTED_PLACES', done), ('WAITING_PLACES', waiting)):
    lines = ''.join(f"  '{i}',\n" for i in sorted(group))
    text = re.sub(which + r": readonly string\[\] = \[.*?\];", lambda m: f"{which}: readonly string[] = [\n{lines}];", text, flags=re.S)
open(path, 'w').write(text)
PY
du -sh public/art/places | cut -f1
