"""Kai's run and his Capoeira walk: eight drawn leg positions under two upper bodies (one per half stride), so that face, arms and jacket
don't flicker. The belts are laid on each other.
  ~/zaikora-art-tools/env/bin/python tools/art/kai-steps.py <folder with the drawings> <shared folder> <capoeira folder>"""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
src, shared, capoeira = sys.argv[1:4]
load = lambda n: Image.open(f'{src}/{n}.png').convert('RGB')
def backdrop(im): a = np.asarray(im); return np.median(a[20:120, 600:740].reshape(-1, 3), axis=0)
# Upper body: top of the belt (left end, right end), and its hand where that hangs lower than the belt.
UPPER = {'run_04-342': ([(330, 394), (470, 394)], []), 'run_07-342': ([(320, 394), (465, 394)], []),
         'walk_04-342': ([(330, 412), (462, 424)], [(468, 380), (560, 380), (560, 462), (468, 462)]), 'walk_06-341': ([(320, 445), (440, 448)], [])}
SIZE = {'walk_06-341': .9}  # drawn with a bigger head than the other
# Hands of the old upper body that hang beside the belt: painted out.
ERASE = {'run_02-342': [(441, 380), (520, 380), (520, 450), (470, 450), (441, 428)], 'walk_02-341': [(452, 380), (560, 380), (560, 470), (482, 478), (452, 452)], 'walk_03-341': [(445, 380), (530, 380), (530, 472), (470, 480), (445, 456)], 'walk_07-341': [(454, 405), (560, 405), (560, 468), (472, 468), (454, 450)], 'walk_08-342': [(456, 380), (560, 380), (560, 458), (470, 458), (456, 440)]}
# Walking, the hips stay level: height of the belt's top in each drawing, and of the lower foot; the legs are stretched or shortened to fit.
LEVEL, HIPS = 428, {'walk_01-341': (415, 738), 'walk_02-341': (437, 733), 'walk_03-341': (440, 762), 'walk_04-342': (418, 733), 'walk_05-341': (450, 765), 'walk_06-341': (447, 738), 'walk_07-341': (447, 738), 'walk_08-342': (408, 735)}
SETS = [(shared, 'run', ['run_04-342'] * 4 + ['run_07-342'] * 4, ['run_01-342', 'run_02-342', 'run_03-342', 'run_04-342', 'run_05-342', 'run_06-342', 'run_07-342', 'run_08-342']),
        (capoeira, 'walk', ['walk_04-342'] * 4 + ['walk_06-341'] * 4, ['walk_01-341', 'walk_02-341', 'walk_03-341', 'walk_04-342', 'walk_05-341', 'walk_06-341', 'walk_07-341', 'walk_08-342'])]
def offset(up, low, belt, heights):
    """How far the lower drawing's belt lies from the upper one's."""
    (x0, y0), (x1, y1) = belt; a, b = (np.asarray(i.filter(ImageFilter.BoxBlur(2))).astype(int) for i in (up, low)); p = a[y0 - 4:y1 + 44, x0 + 20:x1]; best = (1e9, 0, 0)
    for dy in heights:
        for dx in range(-70, 71):
            q = b[y0 - 4 + dy:y1 + 44 + dy, x0 + 20 + dx:x1 + dx]
            if q.shape == p.shape: best = min(best, (np.abs(p[::2, ::3] - q[::2, ::3]).mean(), dx, dy))
    return best
def scaled(im, k, foot):
    n = round(768 * k); r = Image.new('RGB', im.size, tuple(int(v) for v in backdrop(im))); r.paste(im.resize((n, n), Image.LANCZOS), (round(384 - 384 * k), round(foot - foot * k))); return r
def tidy(im):
    """Only the figure itself: crumbs of the old upper body go."""
    a = np.asarray(im).copy(); ink = np.abs(a.astype(int) - backdrop(im)).max(2) > 14; seen = np.zeros_like(ink); parts = []
    for y, x in np.argwhere(ink):
        if seen[y, x]: continue
        seen[y, x] = True; todo, part = [(y, x)], []
        while todo:
            v, w = todo.pop(); part.append((v, w))
            for q in ((v + 1, w), (v - 1, w), (v, w + 1), (v, w - 1)):
                if 0 <= q[0] < 768 and 0 <= q[1] < 768 and ink[q] and not seen[q]: seen[q] = True; todo.append(q)
        parts.append(part)
    parts.sort(key=len)
    for part in parts[:-1]:
        for v, w in part: a[v, w] = backdrop(im)
    return Image.fromarray(a)
for out, clip, uppers, lowers in SETS:
    for i, (u, l) in enumerate(zip(uppers, lowers)):
        up, low = load(u), load(l); belt, hand = UPPER[u]; same = u == l and l not in SIZE
        if l in ERASE: ImageDraw.Draw(low).polygon(ERASE[l], fill=tuple(int(v) for v in backdrop(low)))
        if l in HIPS and not same: low = scaled(low, (HIPS[l][1] - LEVEL) / (HIPS[l][1] - HIPS[l][0]), HIPS[l][1])
        top = HIPS.get(u, (0,))[0]
        if u in SIZE: k = SIZE[u]; top = round(768 + (top - 768) * k); up = scaled(up, k, 768); belt = [(round(384 + (x - 384) * k), round(768 + (y - 768) * k)) for x, y in belt]
        err, dx, dy = (0, 0, 0) if same else offset(up, low, belt, range(-40, 41) if clip == 'run' else range(LEVEL - top - 5, LEVEL - top + 6))
        print(f'{clip}_0{i + 1}', u, l, round(err), dx, dy)
        if not same:
            bg = backdrop(low); d = ImageDraw.Draw(low)
            (x0, y0), (x1, y1) = belt
            line = [(0, 0), (768, 0), (768, y1), (x1, y1), (x0, y0), (0, y0)]
            d.polygon([(x + (dx if 0 < x < 768 else 0), y + dy if y else 0) for x, y in line], fill=tuple(int(v) for v in bg))
            m = Image.new('L', up.size); md = ImageDraw.Draw(m); md.polygon(line, fill=255)
            if hand: md.polygon(hand, fill=255)
            a = np.abs(np.asarray(up).astype(float) - backdrop(up)).max(2)
            m = Image.fromarray((np.clip((a - 8) / 24, 0, 1) * np.asarray(m)).astype('uint8'))
            low.paste(up, (dx, dy), m)
        tidy(low).save(f'{out}/{clip}_0{i + 1}.png')
