"""Finishes Kai's fight drawings so that nothing flickers: one upper body for guard and walk, one head for the calm steps
of the lead punch, and his red lock on the same tuft every time. Originals stay as they are.
  ~/zaikora-art-tools/env/bin/python tools/art/kai-finish.py <drawings> <output folder>"""
import sys, os, glob, json
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter
src, out = sys.argv[1:3]
os.makedirs(out, exist_ok=True)
DEEP = [f'{m}_0{i}' for m in ('kaDragon', 'kaBreaker') for i in (4, 5)]  # the head is lower here
def load(n):
    im = Image.open(f'{src}/{n}.png').convert('RGB')
    if n in ('kaRound_04', 'kaRound_05', 'kaSide_04', 'kaFront_04'): im = ImageEnhance.Color(ImageEnhance.Contrast(im).enhance(1.06)).enhance(1.22)  # came out duller than the rest
    if n in ('kaRound_01', 'kaRound_02', 'kaRound_03', 'kaRound_05') or n[:7] in ('kaFront', 'kaSide_') and n != 'kaSide_04' or n in DEEP:  # hair came out solid black: the usual charcoal inside, ink stays at the edge
        a = np.asarray(im).copy(); dark = Image.fromarray(((a.max(axis=2) < 34) & (np.mgrid[:768, :768][0] < (245 if n in DEEP else 215))).astype('uint8') * 255)
        inside = np.asarray(dark.filter(ImageFilter.MinFilter(9)).filter(ImageFilter.GaussianBlur(1)))[..., None] / 255
        im = Image.fromarray((a * (1 - inside) + np.maximum(a, (33, 33, 36)) * inside).astype('uint8'))
    return im
BASE = load('walk_03')
BELT = 432  # just above the belt in walk_03
# How far the game's own pose sits from walk_03 (measured on the exported poses).
UPPER = {'walk_01': (0, 3), 'walk_02': (0, 2), 'walk_04': (0, 2), 'walk_05': (0, 3), 'walk_06': (0, 3), 'walk_07': (0, 1), 'walk_08': (0, 3), 'idle_01': (-4, -10), 'kaRound_07': (-4, -10),
         **{n: (-4, -10) for n in ('kaReverse_06', 'kaReverse_07', 'kaFront_07', 'kaFront_08', 'kaLunge_07', 'kaLunge_08', 'kaDragon_07', 'kaDragon_08', 'kaSide_07', 'kaBreaker_07', 'kaBreaker_08')}}
HEAD = {'kaLead_01': (-10, -10), 'kaLead_02': (-10, -10), 'kaLead_06': (12, -9), 'kaLead_07': (0, -10)}
# Outline of the head in walk_03, a little outside the ink; then along the jaw, with the back of the neck and the collar's rear tip.
HEAD_LINE = [(330, 172), (325, 125), (342, 88), (372, 68), (440, 60), (482, 82), (486, 160), (462, 185), (459, 222), (446, 256), (433, 267), (418, 265), (402, 256), (388, 243), (378, 236), (372, 246), (316, 246), (312, 180)]
# The red lock on walk_03: a leaf from the crown to the tip of one tuft, and its darker fold.
LEAF = [(423, 107), (441, 121), (446, 140), (447, 160), (439, 175), (435, 165), (435, 153), (435, 130)]
FOLD = [(431, 118), (441, 135), (441, 158)]
# Heads of their own: where the crown and the tip of the same tuft are.
LOCKS = {'kaLead_03': ((448, 105), (465, 176)), 'kaLead_04': ((448, 105), (465, 176)), 'kaLead_05': ((448, 105), (465, 176)), 'kaRound_01': ((368, 75), (385, 143)), 'kaRound_02': ((357, 75), (374, 143)), 'kaRound_03': ((317, 82), (334, 149)), 'kaRound_04': ((295, 101), (309, 158)), 'kaRound_05': ((346, 76), (364, 142)), 'kaRound_06': ((395, 91), (411, 155)),
         'kaReverse_01': ((396, 105), (413, 176)), 'kaReverse_02': ((395, 104), (412, 175)), 'kaReverse_03': ((459, 97), (476, 168)), 'kaReverse_05': ((459, 97), (476, 168)),
         'kaFront_01': ((393, 86), (410, 157)), 'kaFront_02': ((393, 86), (410, 157)), 'kaFront_04': ((355, 81), (372, 152)), 'kaFront_05': ((378, 77), (395, 148)), 'kaFront_06': ((395, 95), (412, 166)),
         'kaSide_01': ((343, 82), (360, 153)), 'kaSide_02': ((343, 82), (360, 153)), 'kaSide_04': ((275, 122), (292, 193)), 'kaSide_05': ((350, 81), (367, 152)), 'kaSide_06': ((394, 100), (411, 171)),
         **{n: ((396, 105), (413, 176)) for n in ('kaLunge_01', 'kaLunge_02', 'kaDragon_01', 'kaDragon_02', 'kaDragon_03')}, 'kaLunge_04': ((459, 97), (476, 168)), 'kaLunge_06': ((475, 122), (492, 193)),
         'kaDragon_04': ((571, 178), (588, 247)), 'kaDragon_06': ((459, 97), (476, 168))}
SAME = {'kaDragon_05': 'kaDragon_04', 'kaReverse_04': 'kaReverse_03', 'kaFront_03': 'kaFront_02', 'kaSide_03': 'kaSide_02', 'kaLunge_03': 'kaLunge_02', 'kaLunge_05': 'kaLunge_04', **{f'kaBreaker_0{i}': f'kaDragon_0{i}' for i in range(1, 9)}}
LOCKS.update({f'lowKick_0{i}': ((508, 312), (527, 384)) for i in range(1, 7)})
LOCKS['kaDragon_05'] = LOCKS['kaDragon_04']
# The newer drawings: found by kai-locks.py.
LOCKS.update({n: v for n, v in json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'kai-locks.json'))).items() if '/' not in n})
SAME.update({'crouch_02': 'lowKick_01', 'prejump_01': 'crouch_01', 'dash_01': 'crouch_01', 'backdash_03': 'crouch_01', 'backdash_01': 'land_01', 'jump_03': 'jump_01', 'flip_01': 'jump_01', 'blockstun_01': 'block_01', 'hitHeavy_02': 'hitHigh_02'})
LOCKS.update({n: LOCKS[o] for n, o in SAME.items() if o in LOCKS})
def curve(p, closed):
    """Smooth line through the points (Catmull-Rom)."""
    n, r = len(p), []
    for i in range(n if closed else n - 1):
        a, b, c, d = (p[(i + k) % n] if closed else p[min(max(i + k, 0), n - 1)] for k in (-1, 0, 1, 2))
        for t in np.linspace(0, 1, 12, endpoint=False):
            r.append(tuple(0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3) for k in (0, 1)))
    return r if closed else r + [p[-1]]
def lock(im, name, at=(0, 0)):
    if name != 'walk_03' and name not in LOCKS: print(f'{name}: no place for the red lock yet'); return im
    crown, tip = LOCKS.get(name, (LEAF[0], LEAF[4]))
    # Turn, scale and move the leaf so that its two ends land on this head's crown and tip.
    c0, t0, c1, t1 = (complex(*p) for p in (LEAF[0], LEAF[4], crown, tip)); k = (t1 - c1) / (t0 - c0); S = 4
    big = im.resize((im.width * S, im.height * S), Image.LANCZOS); d = ImageDraw.Draw(big)
    move = lambda pts: [((z.real + at[0]) * S, (z.imag + at[1]) * S) for z in (c1 + k * (complex(*p) - c0) for p in pts)]
    # Sharp at crown and tip: two curves, not one closed one.
    pts = move(curve(LEAF[:5], False) + curve(LEAF[4:] + LEAF[:1], False))
    d.polygon(pts, fill='#c8262c'); d.line(move(curve(FOLD, False)), fill='#7e1519', width=8, joint='curve'); d.line(pts + pts[:2], fill='#120d12', width=10, joint='curve')
    return big.resize(im.size, Image.LANCZOS)
def mask(points, at, grow=0):
    m = Image.new('L', (768 * 2, 768 * 2)); ImageDraw.Draw(m).polygon([((x + at[0]) * 2, (y + at[1]) * 2) for x, y in points], fill=255)
    if grow: m = m.filter(ImageFilter.MaxFilter(grow * 4 + 1))
    return m.resize((768, 768), Image.LANCZOS)
def shifted(im, at):
    r = Image.new('RGB', im.size, im.getpixel((5, 5))); r.paste(im, at); return r
for f in sorted(glob.glob(f'{src}/*.png')):
    n = os.path.basename(f)[:-4]; im = load(n)
    if n in UPPER:
        x, y = UPPER[n]; top = shifted(BASE, (x, y)); m = Image.new('L', im.size); m.paste(255, (0, 0, 768, BELT + y))
        if n in ('walk_01', 'walk_02'): m.paste(255, (441, 0, 505, 451 + y))  # the hidden fist, down to its end
        m = m.filter(ImageFilter.BoxBlur(2))
        im = lock(Image.composite(top, im, m), 'walk_03', (x, y))
    elif n in HEAD:
        at = HEAD[n]; plain = Image.new('RGB', im.size, im.getpixel((200, 60)))
        # Take the old head away wherever it reaches past the new one, but leave collar and neck.
        a = np.asarray(im).astype(int); yy, xx = np.mgrid[:768, :768]
        above = yy < np.interp(xx - at[0], [300, 362, 372, 376, 402, 433, 446, 460, 486], [205, 212, 226, 234, 250, 262, 250, 222, 200]) + at[1]
        near = (xx > 318 + at[0]) & (xx < 492 + at[0]) & (yy > 60 + at[1])
        im = Image.composite(plain, im, Image.fromarray((above & near).astype('uint8') * 255))
        im = lock(Image.composite(shifted(BASE, at), im, mask(HEAD_LINE, at)), 'walk_03', at)
    else:
        im = lock(im, 'walk_03' if n == 'walk_03' else n)
    im.save(f'{out}/{n}.png')
