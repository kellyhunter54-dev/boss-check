"""Cuts a 4 by 4 picture of companion icons into one file each.
python3 tools/cut_icons.py picture.jpg gemby-2
Then set COMP_ART in icons.js to the new folder name. Order: left to right, top to bottom, as in NAMES.
The frame around each icon is left out, because the site draws its own."""
import sys,os
from PIL import Image
NAMES=['hero','paladin','dark-knight','ice-lightning-mage','fire-poison-mage','bishop','bowmaster','marksman','night-lord','shadower','buccaneer','corsair','night-walker','wind-archer','blaze-wizard','dawn-warrior']
FIRST,STEP,SIZE=.0500,.2377,.1870   # where the first icon starts, how far apart they are, and how big, as a share of the picture
im=Image.open(sys.argv[1]).convert('RGB');W=im.width;out=f'icons/comp/{sys.argv[2]}';os.makedirs(out,exist_ok=True)
for i,n in enumerate(NAMES):
    x,y=(W*(FIRST+STEP*k) for k in(i%4,i//4));s=W*SIZE
    im.crop((round(x),round(y),round(x+s),round(y+s))).resize((288,288),Image.LANCZOS).save(f'{out}/{n}.webp',quality=86,method=6)
