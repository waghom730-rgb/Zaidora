"""Small repairs: Russia's bare pole, Greece's floating beam, the disc on the Gatekeeper's wall, the lit lamp of the empty lighthouse, and poles for banners that hung in the air (Drummer, Colossus). Starts from world/before-retouch each time.
~/zaikora-art-tools/env/bin/python tools/art/retouch-places.py"""
import os
import numpy as np
from PIL import Image, ImageDraw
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

a = load('road_gatekeeper')
x0, x1, y0, y1 = 588, 694, 98, 191
t = np.linspace(0, 1, x1 - x0)[None, :, None]
t = t * t * (3 - 2 * t)
a[y0:y1, x0:x1] = a[y0:y1, x0 - 6:x0].mean(1, keepdims=True) * (1 - t) + a[y0:y1, x1:x1 + 6].mean(1, keepdims=True) * t + rng.normal(0, 1.5, (y1 - y0, x1 - x0, 1))
save('road_gatekeeper', a)

a = load('road_oathbreaker')
lamp = a[60:134, 915:1022]
glow = np.clip((lamp[..., 0] + lamp[..., 1] - 190) / 120, 0, 1)[..., None]
lamp[:] = lamp * (1 - glow) + (lamp.mean(2, keepdims=True) * np.array([0.20, 0.18, 0.25])) * glow
save('road_oathbreaker', a)

def pole(name, x, bar, tip, ground, wood, light):
    """A banner pole behind the cloth: its top above the crossbar, and the part between the cloth's tip and the ground."""
    S, w = 4, 5.5
    im = Image.open(f'{world}/new/places/{name}.png').convert('RGB'); big = im.resize((im.width * S, im.height * S), Image.LANCZOS); d = ImageDraw.Draw(big)
    for y0, y1 in ((bar - 20, bar), (tip - 7, ground)):
        d.rectangle([(x - w - 2) * S, y0 * S, (x + w + 2) * S, y1 * S], fill=(12, 10, 14)); d.rectangle([(x - w) * S, (y0 + 2) * S, (x + w) * S, (y1 - 1) * S], fill=wood)
        d.rectangle([(x + 1) * S, (y0 + 2) * S, (x + w) * S, (y1 - 1) * S], fill=light)
    big.resize(im.size, Image.LANCZOS).save(f'{world}/new/places/{name}.png')
for name, poles, wood, light in (('road_drummer', [(77, 145, 432, 552), (1201, 145, 433, 552)], (44, 30, 26), (74, 48, 34)), ('road_colossus', [(109, 122, 410, 548), (1170, 122, 410, 548)], (22, 34, 66), (44, 66, 112))):
    save(name, load(name))
    for x, bar, tip, ground in poles: pole(name, x, bar, tip, ground, wood, light)
