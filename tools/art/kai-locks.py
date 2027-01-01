"""Finds the scar on Kai's cheek in every newer drawing and puts his red lock on the same tuft from there. Writes the places to
tools/art/kai-locks.json (read by kai-finish.py) and the Capoeira, shared and Kalari drawings, finished,
to three folders (named after the first: capoeira -> shared, kalari; in the tables below Kalari's names start with kl/, those of kai-gestures.py (on the shared sheet) with ge/); the last name is a sheet to check.
  ~/zaikora-art-tools/env/bin/python tools/art/kai-locks.py ~/zaikora-art-tools/kai-capoeira-finished check.png"""
import glob,os,json,cmath,math,sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
HERE=os.path.dirname(os.path.abspath(__file__)); OUT,CHECK=sys.argv[1:3]; os.makedirs(OUT,exist_ok=True); os.chdir(os.environ.get('ZAIKORA_ART_TOOLS',os.path.expanduser('~/zaikora-art-tools')))
src=open(f'{HERE}/kai-finish.py').read()
ns={'Image':Image,'ImageDraw':ImageDraw,'np':np}
a=src.index('LEAF = ['); b=src.index('# Heads of their own'); exec(src[a:b],ns)
a=src.index('def curve'); b=src.index('def mask'); ns['LOCKS']={}; exec(src[a:b],ns)
TURN={'caSweep_02':(4,.95),'caCompass_05':(-34,.86),'caWhirl_02':(10,1),'caSweep_04':(-4,.93),'flip_02':(6,1),'caWhirl_03':(0,1),'caArmada_04':(-12,.95),'caCrescent_02':(-6,1),'caLongTurn_02':(-22,.95),'caCompass_02':(16,.93),'caCompass_03':(-34,.86),'caCompass_04':(-100,.9),
 'hitHigh_01':(-35,1),'hitHeavy_01':(-42,1),'hitBody_01':(18,1),'hitBody_02':(4,.95),'hitHigh_02':(-6,1),'caSweep_01':(0,.95),'land_01':(0,1.0),'block_01':(0,.93),'dash_02':(4,.95),'caSlap_03':(0,.95),
 'launched_01':(-30,1),'parried_01':(-25,1),'knockdown_01':(-30,1),'knockdown_02':(-35,1),'down_01':(-80,.9),'lose_01':(15,1),'victory_02':(-8,1),'getup_01':(0,.9),'thrown_02':(-30,1),'thrown_01':(8,1),'throwHold_02':(4,1)}
OWN={'kai-capoeira':'ca/','kai-shared':'sh/','kai-kalari':'kl/','kai-gestures':'ge/'}; FOLDER={d:OUT.replace('capoeira',d[4:].replace('gestures','shared')) for d in OWN}; [os.makedirs(d,exist_ok=True) for d in FOLDER.values()]
fs=sorted(glob.glob('kai-capoeira/*.png'))+sorted(glob.glob('kai-shared/*.png'))+sorted(glob.glob('kai-kalari/*.png'))+sorted(glob.glob('kai-gestures/*.png'))+[f'kai-pilot/{n}.png' for n in ('block_01','parry_01','crouch_01','land_01','hitHigh_01','hitHigh_02','hitBody_01','hitBody_02','hitHeavy_01','backdash_02','dash_02','jump_01','jump_02','flip_02','dash_03') if os.path.exists(f'kai-pilot/{n}.png')]
SCAR={'getup_01':(283,379),'down_01':(149,596),'dash_01':(547,207),'skid_01':(512,188),'throwHold_01':(470,228)}  # not found by colour
PLACE={'kl/klRise_02':((409,101),(426,151)),'down_01':((75,592),(123,576)),'launched_01':((143,135),(199,156)),'knockdown_01':((168,190),(219,212)),'knockdown_02':((133,186),(182,216))}  # heads tipped far back: set by eye
SCAR.update({'kl/'+n:v for n,v in json.load(open('kai-kalari/scars.json')).items()})  # written by kai-kalari.py
SCAR.update({'ge/'+n:v for n,v in json.load(open('kai-gestures/scars.json')).items()})  # and kai-gestures.py
C=230; cols=9; rows=-(-len(fs)//cols); sh=Image.new('RGB',(cols*C,rows*(C+14)),'white'); d=ImageDraw.Draw(sh); out={}
for i,f in enumerate(fs):
    n=os.path.basename(f)[:-4]; own=OWN.get(os.path.dirname(f),''); new=own in ('kl/','ge/'); key=own+n if new else n; im=Image.open(f).convert('RGB'); A=np.asarray(im).astype(int); r,g,b=A[...,0],A[...,1],A[...,2]
    skin=(r>200)&(g>140)&(g<200)&(b>90)&(b<160); red=(r>130)&(g<110)&(b<100)&(r-g>60)
    sk=np.asarray(Image.fromarray((skin*255).astype('uint8')).filter(ImageFilter.BoxBlur(9)))/255
    ys,xs=np.nonzero(red&(sk>.6)); x,y=SCAR[key] if key in SCAR else (int(np.median(xs)),int(np.median(ys)))
    t,k=TURN.get(key,(0,1)); w=cmath.rect(k,math.radians(t))
    c,p=[complex(x,y)+w*v for v in ((complex(14,-105),complex(27,-48)) if new else (complex(16,-107),complex(32,-36)))]
    if key in PLACE: c,p=[complex(*v) for v in PLACE[key]]
    ns['LOCKS'][n]=out[own+n]=((round(c.real),round(c.imag)),(round(p.real),round(p.imag)))
    im=ns['lock'](im,n)
    if own: im.save(f"{FOLDER[os.path.dirname(f)]}/{n}.png")
    X,Y=(i%cols)*C,(i//cols)*(C+14); sh.paste(im.crop((x-115,y-150,x+115,y+80)),(X,Y+14)); d.text((X+2,Y+1),key,fill='red')
sh.save(CHECK); json.dump(out,open(f'{HERE}/kai-locks.json','w'),indent=0)
