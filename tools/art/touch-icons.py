"""Draws the icons of the on-screen buttons and packs them into a small font, so buttons and help texts show the same signs.
Needs shapely, fonttools and brotli:   python tools/art/touch-icons.py [preview.png]
Every icon is drawn in a 100 x 100 box, y down. The letters are private-use code points; src/systems/touchIcons.ts names them."""
import math, sys
from pathlib import Path
from shapely import affinity as A
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union as U
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

line = lambda w, *p: LineString(p).buffer(w / 2, quad_segs=10)
dot = lambda x, y, r: Point(x, y).buffer(r, quad_segs=16)
def curve(w0, w1, *p):
    """A stroke along a bent line whose width runs from w0 to w1."""
    n = 26; out = []
    a, b, c = p
    for i in range(n + 1):
        t = i / n; x, y = ((1 - t) ** 2 * a[k] + 2 * t * (1 - t) * b[k] + t * t * c[k] for k in (0, 1)); out.append(dot(x, y, max(0.4, (w0 + (w1 - w0) * t) / 2)))
    return U([U([out[i], out[i + 1]]).convex_hull for i in range(n)])
def star(x, y, out, inn, n, turn=0):
    return Polygon([(x + (out if i % 2 == 0 else inn) * math.sin(math.pi * i / n + turn), y - (out if i % 2 == 0 else inn) * math.cos(math.pi * i / n + turn)) for i in range(2 * n)])
def rays(x, y, r0, r1, w, angles):
    """Short strokes away from a point: something was hit."""
    return U([Polygon([(x + r0 * math.cos(a) - w / 2 * math.sin(a), y + r0 * math.sin(a) + w / 2 * math.cos(a)), (x + r0 * math.cos(a) + w / 2 * math.sin(a), y + r0 * math.sin(a) - w / 2 * math.cos(a)), (x + r1 * math.cos(a), y + r1 * math.sin(a))]) for a in map(math.radians, angles)])
soft = lambda g, r: g.buffer(-r).buffer(r * 2, quad_segs=8).buffer(-r)

def fist():
    fingers = [box(15 + i * 17.5, 20 + d, 30 + i * 17.5, 60).buffer(-6).buffer(6) for i, d in enumerate((4, 0, 1, 6))]
    thumb = line(15, (20, 62), (55, 66))
    palm = soft(Polygon([(15, 50), (82, 50), (82, 72), (74, 84), (74, 99), (30, 99), (30, 84), (15, 74)]), 4)
    cuff = box(20, 87.5, 90, 91)
    return U([U(fingers), palm.difference(U(fingers).buffer(3)).difference(thumb.buffer(3)).difference(cuff), thumb]).difference(thumb.buffer(3).difference(thumb))
def fighter(parts, head, r=9.5): return U([line(w, *p) for w, *p in parts] + [dot(*head, r)])
shield = lambda: soft(Polygon([(50, 4), (88, 17), (86, 50), (76, 74), (50, 97), (24, 74), (14, 50), (12, 17)]), 3)
def kick():
    return fighter([(15, (34, 38), (42, 60)), (12.5, (42, 60), (43, 78), (37, 95)), (12.5, (42, 60), (64, 54), (88, 50)), (10, (88, 52), (92, 40)), (8.5, (35, 37), (52, 46), (62, 34)), (8.5, (34, 38), (18, 50), (22, 64))], (31, 18))
def heavy_kick():
    body = fighter([(14, (25, 45), (37, 63)), (12, (37, 63), (42, 79), (36, 96)), (12, (37, 63), (54, 47), (72, 29)), (9, (72, 30), (68, 19)), (8, (26, 44), (12, 54), (14, 69)), (8, (26, 44), (42, 45), (48, 34))], (18, 26), 9)
    return U([body, rays(76, 23, 11, 27, 9, (-100, -60, -20, 20, 60)), curve(1, 7, (58, 92), (88, 82), (88, 52))])
def heavy():
    f = A.translate(A.scale(fist(), 0.8, 0.8, origin=(50, 60)), 0, 9)
    return U([f, rays(49, 62, 44, 61, 12, (-152, -123, -90, -57, -28))])
def run():
    man = fighter([(14, (62, 36), (52, 58)), (11.5, (52, 58), (72, 66), (66, 88)), (11.5, (52, 58), (42, 76), (20, 82)), (8, (62, 36), (76, 48), (90, 40)), (8, (60, 36), (44, 36), (36, 50))], (70, 17))
    return U([man, line(6, (8, 28), (34, 28)), line(6, (2, 45), (24, 45)), line(6, (8, 62), (28, 62))])
def throw():
    man = fighter([(14, (36, 58), (38, 74)), (11, (38, 74), (26, 97)), (11, (38, 74), (54, 97)), (8, (35, 56), (22, 46), (30, 33)), (8, (37, 56), (56, 50), (58, 36))], (39, 42), 8.5)
    other = fighter([(12.5, (30, 24), (60, 24)), (9.5, (30, 24), (16, 14), (5, 22)), (9.5, (30, 25), (17, 27), (8, 38)), (7, (62, 26), (76, 38), (86, 46))], (75, 19), 8.5)
    return U([man.difference(other.buffer(2.5)), other])
def orb():
    ball = dot(66, 52, 27).difference(dot(66, 52, 20).difference(dot(66, 52, 14)))
    tails = U([curve(15, 0, (58, 32), (30, 20), (4, 26)), curve(17, 0, (48, 52), (26, 48), (0, 54)), curve(15, 0, (58, 72), (32, 78), (10, 84))])
    return U([ball, tails.difference(dot(66, 52, 30))])
def ultimate(): return star(50, 50, 50, 28, 9).difference(star(50, 51, 23, 10, 5))
def heart():
    h = U([dot(33, 36, 21), dot(67, 36, 21), Polygon([(15, 47), (85, 47), (50, 90)]), box(33, 30, 67, 50)])
    return soft(h, 2).difference(U([box(45, 32, 55, 66), box(33, 44, 67, 54)]))
def bash():
    s = A.translate(A.scale(shield(), 0.72, 0.9, origin=(50, 50)), -20, 0)
    return U([s.difference(s.buffer(-7).difference(s.buffer(-12))), rays(52, 50, 16, 44, 11, (-50, -18, 18, 50))])
def swap():
    a = U([curve(10, 10, (14, 44), (22, 14), (62, 20)), Polygon([(56, 4), (56, 38), (84, 24)])])
    return U([a, A.rotate(a, 180, origin=(50, 50))])
def lock():
    return U([box(18, 44, 82, 92).buffer(-6).buffer(6), dot(50, 36, 25).difference(dot(50, 36, 15)).union(box(25, 36, 35, 50)).union(box(65, 36, 75, 50)).difference(box(35, 36, 65, 60))]).difference(U([dot(50, 63, 7), box(46.5, 63, 53.5, 80)]))
def rise():
    f = A.translate(A.scale(fist(), 0.6, 0.6, origin=(50, 60)), 0, -18)
    return U([f, Polygon([(20, 60), (32, 76), (26, 76), (26, 98), (14, 98), (14, 76), (8, 76)]), Polygon([(80, 60), (92, 76), (86, 76), (86, 98), (74, 98), (74, 76), (68, 76)])])
def iron():
    s = shield(); return s.difference(s.buffer(-8)).union(A.scale(A.translate(fist(), 1, -8), 0.5, 0.5, origin=(50, 48)))
def wave():
    big = curve(4, 30, (2, 84), (34, 84), (52, 50)).union(dot(56, 42, 22)).difference(dot(64, 50, 14)); tip = Polygon([(48, 22), (72, 16), (97, 34), (74, 36)])
    return U([big, tip, line(8, (10, 96), (90, 96)), curve(12, 2, (62, 80), (78, 82), (94, 66))])
def moon(): return dot(46, 50, 44).difference(dot(64, 42, 37)).union(star(70, 42, 16, 6, 4))
def flow():
    a = curve(2, 13, (6, 40), (38, 2), (66, 26)).union(Polygon([(56, 34), (84, 40), (80, 10)]))
    return U([a, A.rotate(a, 180, origin=(50, 50)), dot(50, 50, 9)])
def lotus():
    leaf = lambda t, s=1: A.rotate(A.scale(dot(50, 50, 32).intersection(dot(50 + 36, 50, 47)).intersection(dot(50 - 36, 50, 47)), 1.5 * s, 1.15 * s, origin=(50, 80)), t, origin=(50, 84))
    out = leaf(0)
    for t in (34, 66):
        for k in (t, -t):
            out = out.union(leaf(k, 0.95).difference(out.buffer(3)))
    return A.scale(out, 0.86, 0.95, origin=(50, 55))
def shift():
    pose = lambda dx: A.translate(fighter([(12, (52, 38), (48, 60)), (10, (48, 60), (62, 74), (58, 94)), (10, (48, 60), (38, 78), (24, 92)), (8, (52, 38), (70, 42), (86, 36))], (56, 18), 9), dx, 0)
    a, b = pose(8), pose(-18); ghost = b.difference(b.buffer(-3.2)).difference(a.buffer(3.5)); return U([a, ghost])
def disc():
    ring = dot(50, 50, 34).difference(dot(50, 50, 22)); cuts = U([A.rotate(Polygon([(50, 50), (94, 44), (94, 58)]), k, origin=(50, 50)) for k in (30, 150, 270)])
    blade = curve(12, 0, (60, 10), (92, 10), (97, 44)); return U([ring.difference(cuts), dot(50, 50, 9)] + [A.rotate(blade, k, origin=(50, 50)) for k in (0, 120, 240)])
def trace(): return U([dot(50, 50, 47).difference(dot(50, 50, 39)), A.rotate(U([Polygon([(50, 14), (61, 50), (39, 50)]), Polygon([(42, 53), (58, 53), (50, 84)])]), 35, origin=(50, 50))])

ICONS = {
    'punch': fist, 'kick': kick, 'heavy': heavy, 'heavyKick': heavy_kick, 'block': lambda: shield().difference(shield().buffer(-8).difference(shield().buffer(-13))), 'dash': run, 'throw': throw,
    'special': orb, 'ultimate': ultimate, 'bash': bash, 'swap': swap, 'lock': lock,
    'RISE': rise, 'IRON': iron, 'HEAL': heart, 'WAVE': wave, 'MOON': moon, 'FLOW': flow, 'LOTUS': lotus, 'SHIFT': shift, 'DISC': disc, 'TRACE': trace,
}
FIRST = 0xE900
root = Path(__file__).resolve().parents[2]
shapes = {n: f().simplify(0.12) for n, f in ICONS.items()}
def glyph(g):
    pen = TTGlyphPen(None); k, up = 11.4, 945  # taller than capital letters, so they read inside a help text
    for poly in getattr(g, 'geoms', [g]):
        for ring, outer in [(poly.exterior, True)] + [(r, False) for r in poly.interiors]:
            pts = [(round(20 + x * k), round(up - y * k)) for x, y in list(ring.coords)[:-1]]
            if (sum((b[0] - a[0]) * (b[1] + a[1]) for a, b in zip(pts, pts[1:] + pts[:1])) > 0) != outer: pts.reverse()
            pen.moveTo(pts[0]); [pen.lineTo(p) for p in pts[1:]]; pen.closePath()
    return pen.glyph()
names = list(ICONS); empty = TTGlyphPen(None).glyph()
fb = FontBuilder(1000, isTTF=True)
fb.setupGlyphOrder(['.notdef'] + names); fb.setupCharacterMap({FIRST + i: n for i, n in enumerate(names)})
glyphs = {'.notdef': empty, **{n: glyph(shapes[n]) for n in names}}
fb.setupGlyf(glyphs); fb.setupHorizontalMetrics({n: (1180, 0 if n == '.notdef' else glyphs[n].xMin) for n in ['.notdef'] + names})
fb.setupHorizontalHeader(ascent=960, descent=-210); fb.setupNameTable({'familyName': 'Zaikora Icons', 'styleName': 'Regular'}); fb.setupOS2(sTypoAscender=960, sTypoDescender=-210, usWinAscent=960, usWinDescent=210); fb.setupPost()
fb.font.flavor = 'woff2'; (root / 'src/assets').mkdir(exist_ok=True); fb.save(root / 'src/assets/zaikora-icons.woff2')
print(len(names), 'icons,', (root / 'src/assets/zaikora-icons.woff2').stat().st_size, 'bytes'); print(' '.join(f'{n}={FIRST + i:X}' for i, n in enumerate(names)))
if len(sys.argv) > 1:
    from PIL import Image, ImageDraw
    w = Image.new('RGB', (6 * 220, 4 * 235), (26, 18, 46)); d = ImageDraw.Draw(w)
    for i, n in enumerate(names):
        big = Image.new('L', (800, 800)); e = ImageDraw.Draw(big)
        for poly in sorted(getattr(shapes[n], 'geoms', [shapes[n]]), key=lambda q: -Polygon(q.exterior).area):
            e.polygon([(x * 8, y * 8) for x, y in poly.exterior.coords], fill=255)
            for r in poly.interiors: e.polygon([(x * 8, y * 8) for x, y in r.coords], fill=0)
        x, y = i % 6 * 220, i // 6 * 235
        w.paste((255, 255, 255), (x + 20, y + 10), big.resize((150, 150), Image.LANCZOS)); w.paste((255, 210, 63), (x + 178, y + 120), big.resize((34, 34), Image.LANCZOS)); d.text((x + 20, y + 180), n, fill='white')
    w.save(sys.argv[1])
