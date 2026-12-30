"""Shades a floor that is too bright for white uniforms and the control hints. Keeps the untouched picture in world/before-shading.
~/zaikora-art-tools/env/bin/python tools/art/shade-floor.py road_korea 548 0.80,0.87,0.97 0.42,0.52,0.70    (id, first floor row, tint at the top and bottom edge)"""
import os, shutil, sys
from PIL import Image
name, top = sys.argv[1], int(sys.argv[2])
a, b = ([float(v) for v in s.split(',')] for s in sys.argv[3:5])
world = os.path.expanduser(os.environ.get('ZAIKORA_ART_TOOLS', '~/zaikora-art-tools')) + '/world'
path, kept = f'{world}/new/places/{name}.png', f'{world}/before-shading/{name}.png'
os.makedirs(os.path.dirname(kept), exist_ok=True)
if not os.path.exists(kept): shutil.copy(path, kept)
im = Image.open(kept).convert('RGB')
w, h = im.size
for y in range(top, h):
    t = (y - top) / (h - 1 - top)
    ease = min(1, (y - top) / 8)  # soft first rows, so no hard edge shows
    row = im.crop((0, y, w, y + 1))
    k = [1 + ((p + (q - p) * t) - 1) * ease for p, q in zip(a, b)]
    im.paste(Image.merge('RGB', [c.point(lambda v, f=f: int(v * f)) for c, f in zip(row.split(), k)]), (0, y))
im.save(path)
