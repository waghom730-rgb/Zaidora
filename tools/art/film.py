#!/usr/bin/env python3
"""Turns the pictures of fight-film.mjs into a moving preview: each move at full speed, then slowed down.
  ~/zaikora-art-tools/env/bin/python tools/art/film.py <folder> <out.gif|out.mp4> karate-jump capoeira-caSlap ..."""
import json, os, subprocess, sys, tempfile
from PIL import Image, ImageDraw, ImageFont
src, out, names = sys.argv[1], sys.argv[2], sys.argv[3:]
LABEL = {'pulse': 'Rising Pulse', 'iron': 'Iron Resolve', 'heal': "Warrior's Recovery", 'wave': 'Crimson Dragon Wave', 'intro': 'Greeting', 'switch': 'Changing art', 'throwBreak': 'Breaking a throw', 'coiledDragon': 'Coiled Dragon', 'monsoonWheel': 'Monsoon Wheel', 'ultimate': 'Inferno Dragon', 'guard': 'Guard', 'parry': 'Parry', 'crouch': 'Crouch', 'jump': 'Jump', 'flip': 'Somersault', 'dash': 'Dash', 'backdash': 'Step back', 'hitHigh': 'Hit in the face', 'hitBody': 'Hit in the body', 'hitHeavy': 'Heavy hit',
         'run': 'Run', 'throw': 'Throw', 'thrown': 'Being thrown', 'walk': 'Walk', 'fall': 'Knocked down', 'launched': 'Launched', 'staggered': 'Staggered', 'victory': 'Victory', 'lose': 'Defeat',
         'breath': 'Stance', 'klPalm': 'Reaching palm', 'klDouble': 'Turning palm', 'klHigh': 'Straight leg kick', 'klLunge': 'Low lunge strike', 'klLeap': 'Leaping kick', 'klSerpent': 'Serpent Flow', 'klStrike': 'Serpent Flow: Strike', 'klRise': 'Rising palm', 'ginga': 'Ginga', 'caSlap': 'Galopante', 'caCrescent': 'Meia lua de frente', 'caArmada': 'Armada', 'caCompass': 'Meia lua de compasso', 'caSweep': 'Rasteira', 'caWhirl': 'Whirlwind', 'caLongTurn': 'Whirlwind: Long Turn'}
font = ImageFont.truetype('/System/Library/Fonts/Helvetica.ttc', 24); tmp = tempfile.mkdtemp(); n = 0
for name in names:
    d = f'{src}/{name}'; count = len(json.load(open(f'{d}/names.json'))); style, move = name.split('-')
    for slow in (1, 3):
        for i in range(count):
            im = Image.open(f'{d}/{i:03d}.jpg').convert('RGB')
            ImageDraw.Draw(im).text((14, 12), f'{"Kalari" if style == "kalaripayattu" else style.capitalize()}: {LABEL[move]}' + ('  (slow)' if slow > 1 else ''), font=font, fill='white', stroke_width=3, stroke_fill='black')
            for _ in range(slow): im.save(f'{tmp}/{n:05d}.jpg', quality=93); n += 1
if out.endswith('.gif'): args = ['-vf', 'fps=25,scale=560:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=160[p];[b][p]paletteuse=dither=bayer:bayer_scale=4']
else: args = ['-c:v', 'libx264', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart']
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', '60', '-i', f'{tmp}/%05d.jpg', *args, out], check=True)
subprocess.run(['rm', '-r', tmp]); print(n, 'pictures', os.path.getsize(out) // 1024, 'KB')
