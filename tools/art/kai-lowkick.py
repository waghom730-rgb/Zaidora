#!/usr/bin/env python3
"""Kai's low kick: a drawn crouch at the game's size, and the side kick's leg joined to it for the strike.
The model stood up every time it was asked to redraw this, so these joined pictures are the drawings themselves.
  ~/zaikora-art-tools/env/bin/python tools/art/kai-lowkick.py   ->  kai-pilot/lowKick_01..06.png"""
import math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
T = os.environ.get('ZAIKORA_ART_TOOLS', os.path.expanduser('~/zaikora-art-tools'))
load = lambda p: np.asarray(Image.open(f'{T}/{p}.png').convert('RGB')).astype(float)
def region(points, soft=0.6):
    m = Image.new('L', (3072, 3072)); ImageDraw.Draw(m).polygon([(x * 4, y * 4) for x, y in points], fill=255)
    return np.asarray(m.resize((768, 768), Image.LANCZOS).filter(ImageFilter.GaussianBlur(soft))) / 255.0
def cutout(im, seed):
    """1 on the fighter, 0 on the background and on the soft floor shadow."""
    near = Image.fromarray(((np.abs(im - im[seed[1], seed[0]]).max(2) < 14) * 255).astype('uint8')).copy(); ImageDraw.floodfill(near, seed, 128)
    out = np.asarray(near) == 128; a = np.where(out, 0.0, 1.0)
    edge = (np.asarray(Image.fromarray((out * 255).astype('uint8')).filter(ImageFilter.MaxFilter(5))) > 0) & ~out
    a[edge] = np.clip(1 - im.min(2) / im[seed[1], seed[0]].min(), 0, 1)[edge]
    return a
BG = np.array([205., 206., 207.])
crouch, side = load('kai-tries/low-crouch'), load('kai-pilot/kaSide_04')
ca, sa = cutout(crouch, (720, 60)), cutout(side, (600, 120))
# The shadow under the crouch is flat grey: not the fighter.
yy, xx = np.mgrid[:768, :768]
shadow = (yy > 655) & (np.ptp(crouch, axis=2) < 8) & (crouch.mean(2) > 110) & (crouch.mean(2) < 200)
ca = np.where(shadow | ((yy > 545) & (xx > 258) & (np.ptp(crouch, axis=2) < 8) & (crouch.mean(2) > 185)), 0, ca)
SCALE, AT = 0.75, (115, 226)
def finish(rgb, a, name):
    flat = rgb * a[..., None] + BG * (1 - a[..., None])
    small = Image.fromarray(np.clip(flat, 0, 255).astype('uint8')).resize((576, 576), Image.LANCZOS)
    im = Image.new('RGB', (768, 768), tuple(int(v) for v in BG)); im.paste(small, AT); 
    for n in name.split(): im.save(f'{T}/kai-pilot/lowKick_0{n}.png')
finish(crouch, ca, '1 2 6')
# The strike: the front leg goes, the side kick's leg comes in behind belt and flap, turned a little towards the floor.
LEG = [(444, 419), (470, 416), (580, 460), (606, 500), (622, 506), (645, 560), (725, 630), (725, 730), (258, 730), (258, 664), (330, 657), (431, 622), (455, 590), (452, 574), (437, 543),
       (418, 503), (402, 467), (399, 462), (409, 469), (425, 473), (435, 446)]
KICK = [(499, 380), (768, 360), (768, 480), (640, 495), (499, 495)]
def kick(degrees, name):
    turn, grow = math.radians(degrees), 1 / SCALE
    c, s = math.cos(turn) / grow, math.sin(turn) / grow
    def place(layer):  # source point (500, 437) lands on (440, 480)
        im = Image.fromarray(np.clip(layer, 0, 255).astype('uint8'))
        return np.asarray(im.transform((768, 768), Image.AFFINE, (c, s, 500 - c * 440 - s * 480, -s, c, 437 + s * 440 - c * 480), Image.BICUBIC)).astype(float)
    # New cloth between hip and leg: flat grey with the ink line above and below, following the leg.
    to = lambda x, y: (440 + ((x - 500) * math.cos(turn) - (y - 437) * math.sin(turn)) * grow, 480 + ((x - 500) * math.sin(turn) + (y - 437) * math.cos(turn)) * grow)
    top = [(425, 417), (441, 422), to(490, 397.5), to(506, 398.5), to(530, 400)]; low = [(385, 505), (408, 532), (428, 541), to(504, 477), to(530, 473.5)]
    cloth = Image.new('RGBA', (3072, 3072)); d = ImageDraw.Draw(cloth); big = lambda pts: [(x * 4, y * 4) for x, y in pts]
    d.polygon(big(top + low[::-1]), fill=(*np.median(side[405:420, 505:520].reshape(-1, 3), 0).astype(int).tolist(), 255))
    d.polygon(big([(385, 480), (425, 520), to(505, 464), to(530, 460)] + low[::-1]), fill=(*np.median(side[463:470, 535:550].reshape(-1, 3), 0).astype(int).tolist(), 255))
    for line in (top, low): d.line(big(line), fill=(8, 8, 10, 255), width=21, joint='curve')
    cloth = np.asarray(cloth.resize((768, 768), Image.LANCZOS)).astype(float)
    ba = ca * (1 - region(LEG)); la = place(sa * region(KICK, 0.3) * 255) / 255; leg = place(side); along = c * (xx - 440) + s * (yy - 480)  # how far down the leg: the new cloth fades into the drawn one
    pa = cloth[..., 3] / 255 * np.clip((26 - along) / 14, 0, 1)
    leg = leg * (1 - pa[..., None]) + cloth[..., :3] * pa[..., None]; la = np.maximum(la, pa)
    a = ba + la * (1 - ba)
    finish((crouch * ba[..., None] + leg * (la * (1 - ba))[..., None]) / np.maximum(a, 1e-3)[..., None], a, name)
kick(15, '3 4')
kick(27, '5')
print('saved')
