"""Paints out two leftovers: the bare pole in Russia and the floating beam in Greece. Starts from world/before-retouch each time.
~/zaikora-art-tools/env/bin/python tools/art/retouch-places.py"""
import os
import numpy as np
from PIL import Image
world = os.path.expanduser(os.environ.get('ZAIKORA_ART_TOOLS', '~/zaikora-art-tools')) + '/world'
load = lambda n: np.asarray(Image.open(f'{world}/before-retouch/{n}.png').convert('RGB')).astype(float)
save = lambda n, a: Image.fromarray(a.clip(0, 255).astype('uint8')).save(f'{world}/new/places/{n}.png')
rng = np.random.default_rng(1)

a = load('road_russia')
x0, x1 = 634, 662
for y in range(54, 552):
    t = np.linspace(0, 1, x1 - x0)[:, None]
    left, right = a[y, x0 - 5:x0].mean(0), a[y, x1:x1 + 5].mean(0)
    a[y, x0:x1] = left * (1 - t) + right * t + rng.normal(0, 1.5, (x1 - x0, 1))
# The forest edge and the snow line behind it: the neighbouring strip instead of a blur, faded in at its sides.
src = load('road_russia')[394:476, x0 - 32:x0 - 32 + (x1 - x0)]
fade = np.minimum(1, np.minimum(np.arange(x1 - x0), np.arange(x1 - x0)[::-1]) / 4)[None, :, None]
a[394:476, x0:x1] = a[394:476, x0:x1] * (1 - fade) + src * fade
save('road_russia', a)

a = load('road_greece')
y0, y1 = 248, 302
t = np.linspace(0, 1, y1 - y0)[:, None, None]
top, bottom = a[y0 - 4:y0].mean(0)[None, 418:788], a[y1:y1 + 4].mean(0)[None, 418:788]
a[y0:y1, 418:788] = top * (1 - t) + bottom * t + rng.normal(0, 1.5, (y1 - y0, 370, 1))
save('road_greece', a)
