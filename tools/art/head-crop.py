"""The head of a road person, enlarged, as the reference for a portrait: from the finished drawing if there is one, else from the game's figure."""
import os
import sys

import numpy as np
from PIL import Image

T = os.environ.get("ZAIKORA_ART_TOOLS", os.path.expanduser("~/zaikora-art-tools"))
name, out = sys.argv[1:]
drawn = f"{T}/world/new/people/{name}.png"
im = Image.open(drawn if os.path.exists(drawn) else f"{T}/world/people/{name}.png").convert("RGBA")
flat = Image.new("RGBA", im.size, (208, 210, 214, 255))
flat.alpha_composite(im)
flat = flat.convert("RGB")
p = np.asarray(flat).astype(int)
ink = abs(p - p[3, 3]).sum(axis=2) > 90
rows = np.where(ink.sum(axis=1) > 3)[0]
top, tall = rows[0], rows[-1] - rows[0]
side = int(tall * 0.36)
# The face is on the front half of the head, above the chest.
xs = np.where(ink[top + int(tall * 0.08) : top + int(tall * 0.16)].any(axis=0))[0]
cx = int(np.percentile(xs, 60))
x, y = cx - side // 2, max(0, top - side // 12)
flat.crop((x, y, x + side, y + side)).resize((640, 640), Image.LANCZOS).save(out)
