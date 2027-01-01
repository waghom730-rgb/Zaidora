"""Cuts the close-ups out of their grey backdrop and packs them into one sheet for the game, with src/render/faceNames.ts saying who is where.
   ~/zaikora-art-tools/env/bin/python tools/art/faces.py
"""
import json
import os
from collections import deque

import numpy as np
from PIL import Image

TOOLS = os.environ.get("ZAIKORA_ART_TOOLS", os.path.expanduser("~/zaikora-art-tools"))
ROOT = os.path.join(os.path.dirname(__file__), "../..")
SIZE, COLUMNS = 200, 10
# Drawing of each mood, and the square of the 640 px drawing that is kept: left, top, side.
FACES = {
    "kai": ("kai-short/finished/face-{}.png", ("neutral", "furious", "hurt"), (0, 0, 640)),
    "mira": ("mira-chosen/face-{}.png", ("neutral", "furious", "hurt"), (50, 14, 560)),
    "ren": ("ren-chosen/face-{}.png", ("neutral", "furious", "hurt"), (30, 0, 580)),
    "kaen": ("faces/kaen-{}-601.png", ("neutral", "shout", "hurt"), (60, 0, 530)),
    "yoru": ("faces/yoru-{}-601.png", ("neutral", "shout", "hurt"), (60, 0, 540)),
}

# The same for people of the road whose head came out small. Everyone else fills the drawing.
SQUARES: dict[str, tuple[int, int, int]] = {}


def cut(im: Image.Image, holes: bool, road: bool) -> Image.Image:
    p = np.asarray(im.convert("RGB")).astype(int)
    h, w, _ = p.shape
    lum = p.mean(axis=2)
    back = lum[4, 4]
    like = (np.ptp(p, axis=2) < 18) & (abs(lum - back) < 26)
    seen = np.zeros((h, w), bool)

    def flood(starts):
        todo, got = deque(starts), list(starts)
        for y, x in starts:
            seen[y, x] = True
        while todo:
            y, x = todo.popleft()
            for a, b in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if 0 <= a < h and 0 <= b < w and like[a, b] and not seen[a, b]:
                    seen[a, b] = True
                    todo.append((a, b))
                    got.append((a, b))
        return got

    # From the top and the upper sides only: further down, white cloth reaches the edge.
    # On the road not from the middle of the top either: white hair or a steel helmet can reach it.
    edge = [(0, x) for x in range(w) if not road or abs(x - w / 2) > w / 5] + [(y, x) for y in range(h * 6 // 10) for x in (0, w - 1)]
    flood([s for s in edge if like[s] and (not road or abs(lum[s] - back) < 14)])
    clear = seen.copy()
    # Backdrop shut in by hair, such as between a ponytail and the neck. Silver hair would be taken for it.
    if holes:
        flat = like & (abs(lum - back) < 12)
        for y in range(0, h, 4):
            for x in range(0, w, 4):
                if flat[y, x] and not seen[y, x]:
                    got = flood([(y, x)])
                    if len(got) > 500 and np.mean([flat[g] for g in got]) > 0.9:
                        clear[tuple(np.transpose(got))] = True
    # Next to the backdrop a pixel is ink mixed with backdrop: ink, as thick as it is dark.
    near = clear.copy()
    for _ in range(2):
        n = near.copy()
        n[1:] |= near[:-1]; n[:-1] |= near[1:]; n[:, 1:] |= near[:, :-1]; n[:, :-1] |= near[:, 1:]
        near = n
    rim = near & ~clear
    alpha = np.where(clear, 0, 255).astype(float)
    alpha[rim] = np.clip(1 - (lum[rim] - 20) / (back - 20), 0, 1) * 255
    rgb = p.copy()
    rgb[rim] = 14
    rgb[clear] = 14
    return Image.fromarray(np.dstack([rgb, alpha]).astype("uint8"), "RGBA")


def violet_eyes(im: Image.Image) -> Image.Image:
    """Yoru's shouting picture came out with red eyes. His are violet."""
    p = np.asarray(im.convert("RGB")).astype(int).copy()
    yy, xx = np.mgrid[: p.shape[0], : p.shape[1]]
    for cx, cy in ((260, 273), (391, 273)):
        eye = ((xx - cx) ** 2 + (yy - cy) ** 2 < 20**2) & (p[..., 0] - p[..., 1] > 45)
        r, g = p[eye, 0], p[eye, 1]
        p[eye] = np.stack([r * 0.8, g * 0.6, r], axis=1)
    return Image.fromarray(p.astype("uint8"))


def recolour(im: Image.Image, who: str) -> Image.Image:
    """The two outfits won on the ladder. Skin has far less colour than hair and cloth, so it stays."""
    p = np.asarray(im.convert("HSV")).astype(int).copy()
    h, sat, v = p[..., 0], p[..., 1], p[..., 2]
    if who == "kaen":  # Midnight: red and orange become blue; the mouth does not.
        yy, xx = np.mgrid[: h.shape[0], : h.shape[1]]
        mouth = (abs(xx - 325) < 75) & (yy > 385) & (yy < 455)
        warm = ((h < 28) | (h > 230)) & (sat > 135) & ~mouth
        h[warm] = 158 - np.where(h[warm] < 128, h[warm], 0) // 2
        sat[warm] = sat[warm] * 8 // 10
    else:  # Crimson: the violet scarf turns black-red, the violet eyes red.
        violet = (h > 180) & (h < 225) & (sat > 60)
        eyes = np.zeros_like(violet)
        eyes[240:305, 220:430] = True
        h[violet] = 250
        scarf = violet & ~eyes
        v[scarf] = v[scarf] * 5 // 10
    return Image.fromarray(np.dstack([h, sat, v]).astype("uint8"), "HSV").convert("RGB")


ROAD = json.load(open(os.path.join(ROOT, "tools/art/words.json")))["faces"]
# Where a gap in the hair shows the backdrop.
GAPS = {"foe_miraDevika", "foe_france", "foe_korea", "foe_usa", "foe_philippines", "foe_china", "foe_israel", "foe_renFerry"}
names, tiles = [], []


def add(name: str, im: Image.Image, square, holes: bool, road: bool = False) -> None:
    x, y, side = square
    names.append(name)
    tiles.append(cut(im, holes, road).crop((x, y, x + side, y + side)).resize((SIZE, SIZE), Image.LANCZOS))


for who, (path, moods, square) in FACES.items():
    for mood, name in zip(moods, ("normal", "shout", "hurt")):
        im = Image.open(os.path.join(TOOLS, path.format(mood))).convert("RGB")
        if (who, name) == ("yoru", "shout"):
            im = violet_eyes(im)
        add(f"{who}:{name}", im, square, who != "yoru")
        if who in ("kaen", "yoru"):
            add(f"{who}@{'kaenMidnight' if who == 'kaen' else 'yoruCrimson'}:{name}", recolour(im, who), square, who != "yoru")
for who in ROAD:
    file = os.path.join(TOOLS, "faces", f"{who}.png")
    if os.path.exists(file):
        add(f"{who.removeprefix('foe_')}:normal", Image.open(file), SQUARES.get(who, (0, 0, 640)), who in GAPS, road=True)
    else:
        print("missing:", who)
sheet = Image.new("RGBA", (COLUMNS * SIZE, -(-len(tiles) // COLUMNS) * SIZE))
for i, t in enumerate(tiles):
    sheet.paste(t, (i % COLUMNS * SIZE, i // COLUMNS * SIZE))
out = os.path.join(ROOT, "public/art/faces.webp")
sheet.save(out, quality=86, method=6)
with open(os.path.join(ROOT, "src/render/faceNames.ts"), "w") as f:
    f.write("// Written by tools/art/faces.py: the pictures of public/art/faces.webp, row by row.\n")
    f.write(f"export const FACE_SIZE = {SIZE};\nexport const FACE_COLUMNS = {COLUMNS};\nexport const FACE_NAMES: readonly string[] = [\n")
    f.writelines(f"  '{n}',\n" for n in names)
    f.write("];\n")
print(len(names), "faces,", os.path.getsize(out) // 1024, "KB")
