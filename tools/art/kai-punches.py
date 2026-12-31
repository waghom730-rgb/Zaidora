#!/usr/bin/env python3
"""Repairs to Kai's drawings that new drawings did not solve: mostly a third arm that the model kept inventing.
The reverse punch at full reach is joined from two good drawings; the side kick is at the end.
Reads kai-pilot-rejected/kaReverse_03-elbow.png (all good but for a rear arm and a short far arm) and kai-pilot/kaReverse_01.png
(a straight arm), writes kai-pilot/kaReverse_03.png. Run with ~/zaikora-art-tools/env/bin/python."""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

T = os.environ.get("ZAIKORA_ART_TOOLS", os.path.expanduser("~/zaikora-art-tools"))
load = lambda p: np.asarray(Image.open(f"{T}/{p}.png").convert("RGB")).astype(float)

def region(points, soft=0.6):
    m = Image.new("L", (768 * 4, 768 * 4))
    ImageDraw.Draw(m).polygon([(x * 4, y * 4) for x, y in points], fill=255)
    return np.asarray(m.resize((768, 768), Image.LANCZOS).filter(ImageFilter.GaussianBlur(soft))) / 255.0

def alpha(im, bg):
    """How much of each pixel is the fighter: 1 inside, falling over the ink line's soft edge."""
    near = Image.fromarray(((np.abs(im - bg).max(2) < 14) * 255).astype("uint8")).copy()
    ImageDraw.floodfill(near, (650, 170), 128)
    out = np.asarray(near) == 128
    a = np.where(out, 0.0, 1.0)
    edge = (np.asarray(Image.fromarray((out * 255).astype("uint8")).filter(ImageFilter.MaxFilter(5))) > 0) & ~out
    a[edge] = np.clip(1 - im.min(2) / bg.min(), 0, 1)[edge]
    return a

body, lead = load("kai-pilot-rejected/kaReverse_03-elbow"), load("kai-pilot/kaReverse_01")
bg = np.median(body[100:240, 560:740].reshape(-1, 3), 0)
bg1 = np.median(lead[100:240, 560:740].reshape(-1, 3), 0)

# The arm behind the back, then the short far arm: both lie over empty background.
REAR = [(366, 249), (363, 256), (357, 268), (352, 283), (349, 300), (348, 318), (350, 338), (351, 350), (330, 440), (150, 440), (150, 235), (330, 235)]
FAR = [(506.5, 299), (500, 303), (499, 318), (496, 340), (494, 361), (503, 358.5), (511, 351), (522, 347), (533, 346.5), (541, 351),
       (546, 361), (549.5, 372), (551.5, 386), (550, 393), (544, 400), (560, 430), (690, 430), (690, 300), (560, 285), (526, 285)]
for r in (REAR, FAR):
    m = region(r)[..., None]
    body = body * (1 - m) + bg * m

# The straight arm goes behind the collar, at the shoulder's height.
ARM = [(452, 285), (470, 285), (482, 274), (545, 270), (590, 255), (640, 255), (640, 335), (560, 345), (452, 345)]
DX, DY = 46, -21
# It is also drawn a tenth longer, so the fist lands where the game's own does.
LONG = 1.1
def place(layer):
    im = Image.fromarray(np.clip(layer, 0, 255).astype("uint8"))
    return np.asarray(im.transform(im.size, Image.AFFINE, (1 / LONG, 0, 452 - (452 + DX) / LONG, 0, 1, -DY), Image.BICUBIC)).astype(float)
arm_a = place(alpha(lead, bg1) * region(ARM, 0.3) * 255)[..., None] / 255
arm = place(lead)
back = bg * (1 - arm_a) + arm * arm_a
a = alpha(body, bg)[..., None]
# The soft edge is black ink over the background: keep the ink, change what is behind it.
out = np.where(a >= 1, body, back * (1 - a))
Image.fromarray(np.clip(out, 0, 255).astype("uint8")).save(f"{T}/kai-pilot/kaReverse_03.png")
print("saved kaReverse_03")

# Side kick, full reach (kai-pilot-rejected/kaSide_04-arms.png): a second front arm, over empty background, goes.
FRONT = [(361.5, 222), (361.5, 262), (364, 263), (373, 281), (383, 300), (391, 318), (398, 334), (400.5, 341), (404, 338.5), (418, 331.5), (425.5, 327),
         (425, 303), (423, 297), (423, 290), (427, 283), (432, 279), (425, 268), (400, 235), (375, 210)]
side = load("kai-pilot-rejected/kaSide_04-arms")
m = region(FRONT)[..., None]
side = side * (1 - m) + np.median(side[120:200, 420:560].reshape(-1, 3), 0) * m
Image.fromarray(side.astype("uint8")).save(f"{T}/kai-pilot/kaSide_04.png")
# Its wind-up lost the black sleeve: the upper body of the drawing before it is the same to the pixel. The knee tops out at 375.
one, two = load("kai-pilot/kaSide_01"), load("kai-pilot-rejected/kaSide_02-sleeve")
yy, xx = np.mgrid[:768, :768]
m = np.clip((np.where(xx < 408, 396, 370) - yy) / 4 + 0.5, 0, 1)[..., None]
Image.fromarray((one * m + two * (1 - m)).astype("uint8")).save(f"{T}/kai-pilot/kaSide_02.png")
print("saved kaSide_04, kaSide_02")

# Lunge punch, coming back (kai-pilot-rejected/kaLunge_06-arms.png): only the arm behind the back is wrong.
BEHIND = [(375.5, 248), (377.5, 262), (381, 266), (378.5, 271), (373.5, 281), (368.5, 291), (364.5, 302), (361.8, 312), (360.8, 325), (360.3, 343),
          (345, 362), (300, 388), (245, 432), (155, 432), (155, 240), (330, 240)]
back = load("kai-pilot-rejected/kaLunge_06-arms")
m = region(BEHIND)[..., None]
back = back * (1 - m) + np.median(back[100:220, 180:320].reshape(-1, 3), 0) * m
Image.fromarray(back.astype("uint8")).save(f"{T}/kai-pilot/kaLunge_06.png")
print("saved kaLunge_06")

# Dragon punch, full reach (kai-pilot-rejected/kaDragon_04-good-spare.png): a fine deep lunge whose vest lost its red front.
PANEL = [(461, 436), (468, 429), (481, 417), (500, 401.5), (514, 389.5), (520.5, 384.5), (541, 395), (536, 402), (520, 420), (505, 432), (501, 447), (478, 446), (466, 441)]
VEE = [(526, 338), (525, 360), (521, 379), (518, 387), (530, 374), (541, 357), (547, 340)]
deep = load("kai-pilot-rejected/kaDragon_04-good-spare")
m = np.maximum(region(PANEL), region(VEE))[..., None]
light = np.clip((deep.mean(2) - 14) / 38, 0, 1.12)[..., None]  # the ink lines and folds stay
deep = deep * (1 - m) + np.array([176, 42, 38]) * light * m
Image.fromarray(np.clip(deep, 0, 255).astype("uint8")).save(f"{T}/kai-pilot/kaDragon_04.png")
print("saved kaDragon_04")
