"""Kai's Kalari drawings: the chosen version of each pose, repaired (stray bits painted out), brought to one head size and set on the
floor where the game's own pose stands.
  ~/zaikora-art-tools/env/bin/python tools/art/kai-kalari.py <candidates> <guides> <out folder>"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
src, guides, out = sys.argv[1:4]; os.makedirs(out, exist_ok=True)
FLOOR = 748  # lowest sole, in the drawing's 768 x 768 square
# pose: (version, size[, drawing made for another pose])
PICK = {'idle_01': (351, .9), 'block_01': (351, .9), 'dash_01': (351, .9, 'dash_02'), 'dash_02': (351, .84, 'dash_01'), 'dash_03': (351, .94),
        'klPalm_01': (351, .89), 'klPalm_02': (351, .885, 'palm-klPalm_02'), 'klDouble_02': (352, .885, 'palm-klDouble_02'), 'klHigh_01': (351, 1), 'klHigh_02': (351, 1), 'klHigh_03': (351, .935), 'klHigh_04': (351, .98),
        'klLunge_01': (351, .91), 'klLunge_03': (351, .93), 'klLeap_01': (351, .91), 'klLeap_02': (351, 1), 'klLeap_03': (361, .95), 'klLeap_04': (351, .945),
        'klSerpent_01': (351, .81), 'klSerpent_03': (351, .84), 'klSerpent_04': (351, 1), 'klRise_01': (351, .91), 'klRise_02': (352, .97)}
# The scar on his cheek in the untouched drawing (by drawing name); kai-locks.py hangs the red lock from it.
SCAR = {'palm-klPalm_02': (399, 172), 'palm-klDouble_02': (357, 161), 'idle_01': (451, 199), 'block_01': (434, 198), 'dash_01': (571, 278), 'dash_02': (467, 198), 'dash_03': (509, 219), 'klPalm_01': (405, 173), 'klPalm_02': (431, 188), 'klDouble_02': (400, 167),
        'klHigh_01': (440, 194), 'klHigh_02': (407, 193), 'klHigh_03': (311, 183), 'klHigh_04': (316, 178), 'klLunge_01': (471, 202), 'klLunge_03': (566, 233), 'klLeap_01': (483, 228), 'klLeap_02': (425, 194), 'klLeap_03': (256, 214), 'klLeap_04': (442, 190),
        'klSerpent_01': (492, 252), 'klSerpent_03': (579, 252), 'klSerpent_04': (527, 253), 'klRise_01': (481, 230), 'klRise_02': (448, 201)}
scars = {}
AIR = {'klLeap_02', 'klLeap_03'}
INK = (14, 13, 15)
# Painted out / filled / outlined again.
ROTATE = {'klLeap_03': 22}  # clockwise
ERASE = {'klLeap_03': [[(459, 430), (483, 406), (600, 395), (745, 340), (745, 480), (630, 500), (500, 490), (494, 484), (476, 458)]],
         'klSerpent_03': [[(690, 385), (700, 379), (740, 379), (740, 416), (680, 416), (682, 402)]],
         'klHigh_02': [[(262, 386), (322, 393), (326, 402), (321, 412), (311, 443), (303, 452), (285, 482), (290, 492), (281, 520), (283, 540), (248, 534)]],
         'klSerpent_01': [[(110, 648), (145, 648), (147, 668), (152, 683), (165, 690), (199, 690), (199, 658), (240, 672), (243, 668), (285, 708), (285, 730), (110, 730)]]}
FILL = {'klSerpent_01': [([(241, 664), (244, 688), (258, 702), (280, 707), (290, 690), (262, 660)], (62, 61, 64))]}
LINE = {'klLeap_03': [[(486, 402), (457, 429), (463, 438), (480, 462), (497, 488)]], 'klSerpent_03': [[(703, 377), (692, 384)]], 'klHigh_02': [[(325, 403), (312, 446)], [(294, 491), (282, 523)]],
        'klSerpent_01': [[(147, 655), (152, 680), (164, 688), (199, 689)], [(240, 660), (244, 688), (258, 702), (284, 707)]]}
def backdrop(im): return tuple(int(v) for v in np.median(np.asarray(im)[20:120, 680:740].reshape(-1, 3), axis=0))
def open_hand(im):
    """The rising palm: the open hand of a second drawing on this one's wrist (the picture moves down to make room for it)."""
    bg = backdrop(im); page = Image.new('RGB', (768, 768), bg); page.paste(im, (0, 24)); k = 1.08
    hand = Image.open(f'{src}/palm-klRise_02-351.png').convert('RGB'); far = np.abs(np.asarray(hand).astype(float) - backdrop(hand)).max(2)
    m = Image.new('L', (768, 768)); ImageDraw.Draw(m).polygon([(450, 0), (620, 0), (620, 116), (509, 116), (466, 95), (464, 78), (450, 60)], fill=255)
    m = Image.fromarray((np.clip((far - 8) / 24, 0, 1) * np.asarray(m)).astype('uint8')); n = round(768 * k)
    ImageDraw.Draw(page).polygon([(466, 96), (511, 117), (560, 117), (560, 0), (462, 0), (462, 90)], fill=bg)  # the old fist
    page.paste(hand.resize((n, n), Image.LANCZOS), (round(489 - 487 * k), round(107 - 104 * k)), m.resize((n, n))); return page
def figure(im):
    """The largest connected shape."""
    ink = np.abs(np.asarray(im).astype(int) - backdrop(im)).max(2) > 22; seen = np.zeros_like(ink); best = []
    for y, x in np.argwhere(ink[::4, ::4]) * 4:
        if seen[y, x]: continue
        seen[y, x] = True; todo, part = [(y, x)], []
        while todo:
            v, w = todo.pop(); part.append((v, w))
            for q in ((v + 1, w), (v - 1, w), (v, w + 1), (v, w - 1)):
                if 0 <= q[0] < 768 and 0 <= q[1] < 768 and ink[q] and not seen[q]: seen[q] = True; todo.append(q)
        if len(part) > len(best): best = part
    m = np.zeros_like(ink); m[tuple(np.array(best).T)] = True; return m
for n, (seed, k, *other) in PICK.items():
    im = Image.open(f'{src}/{(other or [n])[0]}-{seed}.png').convert('RGB')
    if n == 'klRise_02': im = open_hand(im)
    bg = backdrop(im); d = ImageDraw.Draw(im)
    for p in ERASE.get(n, []): d.polygon(p, fill=bg)
    for p, c in FILL.get(n, []): d.polygon(p, fill=c)
    for p in LINE.get(n, []): d.line(p, fill=INK, width=5, joint='curve')
    m = figure(im); a = np.asarray(im).copy()
    grow = m.copy()
    for s in range(1, 4): grow[s:] |= m[:-s]; grow[:-s] |= m[s:]; grow[:, s:] |= m[:, :-s]; grow[:, :-s] |= m[:, s:]
    a[~grow] = bg; im = Image.fromarray(a)
    scar = SCAR[(other or [n])[0]]
    if n in ROTATE:
        t = np.radians(ROTATE[n]); u, v = scar[0] - 384, scar[1] - 384; scar = (314 + u * np.cos(t) - v * np.sin(t), 384 + u * np.sin(t) + v * np.cos(t))
        im = im.rotate(-ROTATE[n], Image.BICUBIC, translate=(-70, 0), fillcolor=bg); m = np.asarray(Image.fromarray((m * 255).astype('uint8')).rotate(-ROTATE[n], translate=(-70, 0))) > 128
    w = round(768 * k); im = im.resize((w, w), Image.LANCZOS); m = np.asarray(Image.fromarray((m * 255).astype('uint8')).resize((w, w))) > 128
    g = np.asarray(Image.open(f'{guides}/{n}.png').convert('RGBA').crop((70, 15, 550, 495)).resize((768, 768)).split()[3]) > 128
    ys, xs = np.nonzero(m); best = (-1, 0, 0); G = g[::4, ::4]
    for dy in (range(-60, 120, 4) if n in AIR else [FLOOR - ys.max()]):
        for dx in range(6 - xs.min(), 762 - xs.max(), 4):
            t = np.zeros((768, 768), bool); Y, X = ys[::7] + dy, xs[::7] + dx; ok = (Y >= 0) & (Y < 768); hit = g[Y[ok], X[ok]].sum(); best = max(best, (hit, dx, dy))
    _, dx, dy = best; page = Image.new('RGB', (768, 768), bg); page.paste(im, (dx, dy))
    x, y = scar; scars[n] = (round(x * k + dx), round(y * k + dy)); page.save(f'{out}/{n}.png'); print(n, seed, k, 'moved', dx, dy, 'front', xs.max() + dx - np.nonzero(g)[1].max(), 'top', ys.min() + dy - np.nonzero(g)[0].min())
# The low walk: the stance's own upper body, carried along on eight drawn leg positions. Belt's upper edge (left end, right end) and size of each.
BELT = ((298, 403), (415, 445))
WALK = [('walk_01-362', .88, (289, 426), (399, 456)), ('walk_02-362', .86, (308, 406), (420, 454)), ('walk_03-362', .93, (283, 422), (407, 452)), ('walk_04-362', .94, (285, 434), (407, 476)),
        ('walk_05-351', .87, (297, 396), (415, 444)), ('walk_06-362', .93, (293, 434), (419, 466)), ('walk_07-362', .93, (293, 434), (417, 468)), ('walk_08-361', .94, (285, 438), (407, 482))]
OLD_HAND = {'walk_02-362': [(262, 380), (308, 400), (290, 446), (276, 446)]}
k0 = PICK['idle_01'][1]; top = Image.open(f'{out}/idle_01.png'); X0, Y0 = scars['idle_01'][0] - SCAR['idle_01'][0] * k0, scars['idle_01'][1] - SCAR['idle_01'][1] * k0
at = lambda p: (p[0] * k0 + X0, p[1] * k0 + Y0)
(ax, ay), (bx, by) = at(BELT[0]), at(BELT[1])
keep = Image.new('L', (768, 768)); d = ImageDraw.Draw(keep)
d.polygon([(0, 0), (768, 0), (768, by + 4), (bx + 3, by + 5), (ax - 3, ay + 5), (ax - 8, ay - 10), (0, ay - 10)], fill=255)
d.polygon([at(p) for p in [(215, 370), (279, 370), (279, 428), (270, 452), (215, 452)]], fill=255)  # the far fist
soft = np.clip((np.abs(np.asarray(top).astype(float) - backdrop(top)).max(2) - 8) / 24, 0, 1)
keep = Image.fromarray((soft * np.asarray(keep)).astype('uint8'))
for i, (n, k, (lx, ly), (rx, ry)) in enumerate(WALK):
    im = Image.open(f'{src}/{n}.png').convert('RGB'); bg = backdrop(im); d = ImageDraw.Draw(im)
    if n == 'walk_02-362': d.line([(370, 765), (393, 765)], fill=INK, width=5)  # the drawing ends at the toe
    d.polygon([(0, 0), (768, 0), (768, ry - 24), (rx + 8, ry - 24), (rx, ry), (lx, ly), (lx - 14, ly + 14), (0, ly + 14)], fill=bg)
    if n in OLD_HAND: d.polygon(OLD_HAND[n], fill=bg)
    a = np.asarray(im).copy(); m = figure(im)
    for s in range(1, 4): m[s:] |= m[:-s]; m[:-s] |= m[s:]; m[:, s:] |= m[:, :-s]; m[:, :-s] |= m[:, s:]
    a[~m] = bg; w = round(768 * k); im = Image.fromarray(a).resize((w, w), Image.LANCZOS)
    foot = np.nonzero((np.abs(np.asarray(im).astype(int) - bg).max(2) > 60).sum(1) > 6)[0].max()
    dx, dy = round((ax + bx) / 2 - (lx + rx) / 2 * k), FLOOR - foot; sink = round((ly + ry) / 2 * k + dy - (ay + by) / 2)
    page = Image.new('RGB', (768, 768), bg); page.paste(im, (dx, dy)); page.paste(top, (0, sink), keep)
    page.save(f'{out}/walk_0{i + 1}.png'); scars[f'walk_0{i + 1}'] = (scars['idle_01'][0], scars['idle_01'][1] + sink); print('walk', i + 1, n, 'body lower by', sink)
json.dump(scars, open(f'{out}/scars.json', 'w'))
