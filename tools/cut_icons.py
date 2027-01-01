"""Cuts a 4 by 4 picture of companion icons into one file each.
Big art:      python3 tools/cut_icons.py picture.jpg gemby-2
Small, white: python3 tools/cut_icons.py picture.jpg line-2 line
Then set COMP_ART (big) or COMP_LINE (small) in icons.js to the new folder name.
Order: left to right, top to bottom, as in NAMES. Frames in the picture are left out, because the site draws its own.
For the small ones only the shape is kept, so the site can give them any color."""
import sys,os
from PIL import Image
NAMES=['hero','paladin','dark-knight','ice-lightning-mage','fire-poison-mage','bishop','bowmaster','marksman','night-lord','shadower','buccaneer','corsair','night-walker','wind-archer','blaze-wizard','dawn-warrior']
line=len(sys.argv)>3 and sys.argv[3]=='line'
# where the first icon starts, how far apart they are, and how big, as a share of the picture
FIRST,STEP,SIZE=(.1014,.2220,.1310) if line else (.0500,.2377,.1870)
im=Image.open(sys.argv[1]).convert('L' if line else 'RGB');W=im.width;out=f'icons/comp/{sys.argv[2]}';os.makedirs(out,exist_ok=True)
for i,n in enumerate(NAMES):
    x,y=(W*(FIRST+STEP*k) for k in(i%4,i//4));s=W*SIZE
    c=im.crop((round(x),round(y),round(x+s),round(y+s)))
    if line:
        a=c.point(lambda v:max(0,min(255,round((v-60)*255/170)))).resize((96,96),Image.LANCZOS)
        c=Image.new('RGBA',a.size,(255,255,255,0));c.putalpha(a);c.save(f'{out}/{n}.webp',lossless=True,method=6)
    else:c.resize((288,288),Image.LANCZOS).save(f'{out}/{n}.webp',quality=86,method=6)
