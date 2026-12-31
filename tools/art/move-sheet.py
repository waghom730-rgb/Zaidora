#!/usr/bin/env python3
"""Sheets and before/after previews from the pictures move-frames.mjs makes.
  move-sheet.py sheet <frames> <out.jpg> <move> [move...]       one row a move
  move-sheet.py versus <before> <after> <out.gif> <move=Name>... old on the left, new on the right: real speed, then slowed"""
import glob, os, sys
from PIL import Image, ImageDraw, ImageFont
font = ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 20)
def frames(d, m): return [Image.open(p).convert('RGBA') for p in sorted(glob.glob(f'{d}/{m}_*.png'))]
def text(im, x, y, t): ImageDraw.Draw(im).text((x, y), t, font=font, fill='white', stroke_width=3, stroke_fill='black')
if sys.argv[1] == 'sheet':
    d, out, moves = sys.argv[2], sys.argv[3], sys.argv[4:]; N = int(os.environ.get("COLS", 12))
    w = Image.new('RGB', (N * 170, len(moves) * 190), (208, 210, 214))
    for r, m in enumerate(moves):
        f = frames(d, m); last = min(len(f) - 1, 33) if m != 'idle' else len(f) - 1
        for i in range(N):
            t = round(i * last / (N - 1)); s = f[t].crop((60, 60, 600, 540)).resize((203, 180), Image.LANCZOS)
            w.paste(s, (i * 170 - 12, r * 190 + 8), s); text(w, i * 170 + 4, r * 190 + 2, f'{m if i == 0 else ""} {t}')
    w.save(out, quality=88)
else:
    a, b, out, moves = sys.argv[2], sys.argv[3], sys.argv[4], [x.split('=') for x in sys.argv[5:]]
    bg = Image.open(glob.glob('public/art/places/dojo*')[0]).convert('RGB').resize((1280, 720)).crop((300, 270, 780, 650)); fr = []
    for m, name in moves:
        A, B = frames(a, m), frames(b, m); idle = m == 'idle'
        for slow in ((1,) if idle else (1, 3)):
            for t in range(0, len(A) * slow, 1 if idle or slow == 1 else 2):
                if slow == 1 and not idle and t % 2: continue
                w = Image.new('RGB', (964, 380))
                for k, F in enumerate((A, B)):
                    im = bg.copy(); s = F[min(len(F) - 1, t // slow)].resize((465, 420), Image.LANCZOS); im.paste(s, (0, 0), s)
                    text(im, 12, 10, ('Before' if k == 0 else 'New') + f': {name}' + (' (slowed down)' if slow > 1 else '')); w.paste(im, (k * 484, 0))
                fr.append(w)
    pal = fr[len(fr) // 2].quantize(160); q = [f.quantize(palette=pal, dither=0) for f in fr]
    q[0].save(out, save_all=True, append_images=q[1:], duration=[30, 40] * (len(q) // 2) + [30] * (len(q) % 2), loop=0)
    print(len(fr), 'pictures', os.path.getsize(out) // 1024, 'KB')
