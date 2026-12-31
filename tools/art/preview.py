#!/usr/bin/env python3
"""Moving preview and picture sheet of Kai's drawn moves, from the packed sheet, with the game's own timing. The Whirlwind's
wheel is not turned here: judge that one in a real fight (fight-photos.mjs).
  ~/zaikora-art-tools/env/bin/python tools/art/preview.py <docs/art/name> <move> [move...]
Also: preview.py --compare <out.png> <drawing>...  puts new drawings under the game's poses."""
import glob, json, os, re, sys
from PIL import Image, ImageDraw, ImageFont
T = os.environ.get('ZAIKORA_ART_TOOLS', os.path.expanduser('~/zaikora-art-tools'))
if sys.argv[1] == '--compare':
    names = sys.argv[3:]; c = min(6, len(names)); w = Image.new('RGB', (c * 330, -(-len(names) // c) * 660), (208, 210, 214))
    for i, n in enumerate(names):
        x, y = i % c * 330, i // c * 660
        g = Image.open(f'{T}/kai-poses/kai_karate_{n}.png').convert('RGBA').crop((70, 15, 550, 495)).resize((330, 330)); w.paste(g, (x, y), g)
        if os.path.exists(f'{T}/kai-pilot/{n}.png'): w.paste(Image.open(f'{T}/kai-pilot/{n}.png').convert('RGB').resize((330, 330)), (x, y + 330))
        ImageDraw.Draw(w).text((x + 5, y + 5), n, fill='red')
    w.save(sys.argv[2]); sys.exit()
out, moves = sys.argv[1], sys.argv[2:]
STYLE = 'capoeira' if moves[0].startswith('ca') else 'karate'
NAMES = {'kaLead': 'Lead punch', 'kaRound': 'Roundhouse', 'kaReverse': 'Reverse punch', 'kaFront': 'Front kick', 'lowKick': 'Low kick', 'kaLunge': 'Lunge punch', 'kaDragon': 'Dragon punch', 'kaSide': 'Side kick', 'kaBreaker': 'Guard breaker',
         'caSlap': 'Galopante', 'caCrescent': 'Meia lua de frente', 'caArmada': 'Armada', 'caCompass': 'Meia lua de compasso', 'caSweep': 'Rasteira', 'caWhirl': 'Whirlwind', 'caLongTurn': 'Long turn'}
HOLDS = {m: [int(x) for x in re.findall(r'\d+', h)] for m, h in re.findall(r'^  (\w+): (\{ startup.*\}),$', open('src/render/pilotSprites.ts').read(), re.M)}
sheet = Image.open(f'public/art/kai-{STYLE}-pilot.png').convert('RGBA'); J = json.load(open(f'public/art/kai-{STYLE}-pilot.json'))['frames']
def cell(c, i):
    if STYLE == 'capoeira' and c != 'idle' and i == len(HOLDS[c]) - 1: c, i = 'idle', 0  # `rest`: already back in the ginga
    f = J[f'kai_{STYLE}_{c}_{i + 1:02d}']; r, s = f['frame'], f['spriteSourceSize']; im = Image.new('RGBA', (620, 560))
    im.paste(sheet.crop((r['x'], r['y'], r['x'] + r['w'], r['y'] + r['h'])), (s['x'], s['y'])); return im
def held(h, t):
    for i, x in enumerate(h):
        t -= x
        if t < 0: return i
bg = Image.open(glob.glob('public/art/places/dojo*')[0]).convert('RGB').resize((1280, 720)).crop((320, 240, 960, 660))
font = ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 22); seq = []
for m in moves:
    for slow in (1, 3):
        seq += [('idle', 0, NAMES[m])] * 8 + [(m, held(HOLDS[m], t // slow), NAMES[m] + (' (slowed down)' if slow > 1 else '')) for t in range(0, sum(HOLDS[m]) * slow, 2)]
    seq += [('idle', 0, NAMES[m])] * 7
fr = []
for c, i, label in seq:
    im = bg.copy(); s = cell(c, i).resize((434, 392), Image.LANCZOS); im.paste(s, (33, 56), s)
    ImageDraw.Draw(im).text((14, 12), label, font=font, fill='white', stroke_width=3, stroke_fill='black'); fr.append(im)
pal = fr[len(fr) // 2].quantize(200); q = [f.quantize(palette=pal, dither=0) for f in fr]
q[0].save(out + '.gif', save_all=True, append_images=q[1:], duration=[30, 40] * (len(q) // 2) + [30] * (len(q) % 2), loop=0)
cols = max(len(HOLDS[m]) for m in moves); w = Image.new('RGB', (cols * 250, len(moves) * 275), (208, 210, 214))
for r, m in enumerate(moves):
    for i in range(len(HOLDS[m])): s = cell(m, i).crop((60, 20, 600, 510)).resize((270, 245), Image.LANCZOS); w.paste(s, (i * 250 - 10, r * 275 + 30), s)
    ImageDraw.Draw(w).text((14, r * 275 + 6), NAMES[m], font=font, fill='black')
w.save(out + '.jpg', quality=88); print(len(fr), 'pictures', os.path.getsize(out + '.gif') // 1024, 'KB')
