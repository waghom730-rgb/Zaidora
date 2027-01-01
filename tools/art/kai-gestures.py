"""Kai's abilities, fusion moves, greeting and changing art: the chosen drawings, brought to one head size and set where the game's pose
stands. Goes on the shared sheet.   ~/zaikora-art-tools/env/bin/python tools/art/kai-gestures.py <candidates> <guides> <out folder>"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
src, guides, out = sys.argv[1:4]; os.makedirs(out, exist_ok=True)
text = open(f'{os.path.dirname(os.path.abspath(__file__))}/kai-kalari.py').read()
exec(text[text.index('def backdrop'):text.index('def open_hand')]); exec(text[text.index('def figure'):text.index('for n, (seed')])
FLOOR, INK = 748, (14, 13, 15)
# pose: (version, size, scar on the cheek in the untouched drawing[, up by])
PICK = {'pulse_02': (372, 1, (411, 181), 20), 'iron_01': (371, .94, (429, 176)), 'iron_02': (372, .91, (403, 165)), 'coil_01': (372, .98, (520, 245)), 'wheel_02': (372, 1, (262, 184)),
        'heal_01': (372, .88, (536, 280)), 'heal_02': (372, .84, (454, 198)), 'switch_01': (372, 1, (397, 176)),
        'intro_01': (372, 1, (392, 173)), 'intro_02': (372, 1, (395, 181)), 'intro_03': (371, .97, (443, 174)),
        'wave_01': (372, .79, (472, 192)), 'wave_02': (372, .85, (466, 195))}
AIR = {'pulse_02', 'wheel_02'}
ERASE, LINE = {}, {}
def palms(im):
    """The Dragon Wave: the open hand of a Kalari drawing on both wrists instead of the fists (the picture moves left to make room)."""
    bg = backdrop(im); page = Image.new('RGB', (860, 768), bg); page.paste(im, (0, 0))
    hand = Image.open(f'{src}/../kai-cands3/palm-klDouble_02-352.png').convert('RGB'); far = np.abs(np.asarray(hand).astype(float) - backdrop(hand)).max(2)
    m = Image.new('L', (768, 768)); ImageDraw.Draw(m).polygon([(629, 150), (700, 90), (768, 90), (768, 230), (640, 230)], fill=255)
    m = Image.fromarray((np.clip((far - 8) / 24, 0, 1) * np.asarray(m)).astype('uint8'))
    near = page.crop((0, 0, 860, 768)); d = ImageDraw.Draw(page); d.polygon([(686, 200), (860, 200), (860, 360), (686, 360)], fill=bg)
    for (x, y), k in (((690, 270), .9), ((688, 311), 1.04)):  # the far hand, then the near one
        if k > 1: page.paste(near.crop((600, 292, 690, 360)), (600, 292))
        n = round(768 * k); page.paste(hand.resize((n, n), Image.LANCZOS), (round(x - 632 * k), round(y - 195 * k)), m.resize((n, n), Image.LANCZOS))
        d = ImageDraw.Draw(page); white, *edges = ([(684, 289), (699, 289), (699, 333), (684, 334)], [(682, 290), (702, 288)], [(682, 333), (704, 331)]) if k > 1 else ([(683, 252), (695, 252), (695, 288), (683, 288)], [(676, 253), (700, 249)])
        d.polygon(white, fill=(240, 242, 243)); [d.line(e, fill=INK, width=4) for e in edges]  # the bandage closed where the two meet
    return page.crop((50, 0, 818, 768))
scars = {}
for n, (seed, k, scar, *up) in PICK.items():
    im = Image.open(f'{src}/{n}-{seed}.png').convert('RGB')
    if n == 'wave_02': im = palms(im)
    bg = backdrop(im); d = ImageDraw.Draw(im)
    for p in ERASE.get(n, []): d.polygon(p, fill=bg)
    for p in LINE.get(n, []): d.line(p, fill=INK, width=5, joint='curve')
    m = figure(im); grow = m.copy(); a = np.asarray(im).copy()
    for s in range(1, 4): grow[s:] |= m[:-s]; grow[:-s] |= m[s:]; grow[:, s:] |= m[:, :-s]; grow[:, :-s] |= m[:, s:]
    a[~grow] = bg; w = round(768 * k); im = Image.fromarray(a).resize((w, w), Image.LANCZOS); m = np.asarray(Image.fromarray((m * 255).astype('uint8')).resize((w, w))) > 128
    g = np.asarray(Image.open(f'{guides}/{n}.png').convert('RGBA').crop((70, 15, 550, 495)).resize((768, 768)).split()[3]) > 128
    ys, xs = np.nonzero(m); best = (-1, 0, 0)
    for dy in (range(-60, 61, 4) if n in AIR else [FLOOR - ys.max()]):
        for dx in range(6 - xs.min(), 762 - xs.max(), 4):
            Y, X = ys[::7] + dy, xs[::7] + dx; ok = (Y >= 0) & (Y < 768); best = max(best, (g[Y[ok], X[ok]].sum(), dx, dy))
    _, dx, dy = best; dy -= up[0] if up else 0
    page = Image.new('RGB', (768, 768), bg); page.paste(im, (dx, dy)); page.save(f'{out}/{n}.png')
    scars[n] = (round(scar[0] * k + dx), round(scar[1] * k + dy)); print(n, seed, k, 'moved', dx, dy, 'top', ys.min() + dy, 'sides', xs.min() + dx, xs.max() + dx)
json.dump(scars, open(f'{out}/scars.json', 'w'))
