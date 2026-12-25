# Copyright (c) 2026 Ali Almadhoun Mohammed Kinan. All rights reserved. Proprietary - see LICENSE.
"""python scripts/launch-scenes/logos.py public/assets   (from the repository root)

Cuts the plain background off the original logo files (nothing inside the logo changes)."""
import sys
from PIL import Image, ImageChops, ImageDraw, ImageFilter
OUT=sys.argv[1]; P='public/assets/'
for a,f in dict(shop='icon-512',seller='icon-seller-512',admin='icon-admin-512',warehouse='icon-warehouse-512',ship='icon-ship-512',reels='icon-reels-512').items():
    im=Image.open(P+f+'.png').convert('RGB')
    im=im.resize((1024,1024),Image.LANCZOS)
    w=im.copy()
    for c in ((3,3),(1020,3),(3,1020),(1020,1020),(512,150)): ImageDraw.floodfill(w,c,(255,0,255),thresh=70)
    bg=Image.frombytes('L',w.size,bytes(255 if p==(255,0,255) else 0 for p in w.get_flattened_data()))
    m=ImageChops.invert(bg).filter(ImageFilter.MinFilter(5)).filter(ImageFilter.GaussianBlur(1.6))
    out=im.convert('RGBA'); out.putalpha(m); b=m.point(lambda v:255 if v>8 else 0).getbbox()
    out=out.crop(b); s=max(out.size); sq=Image.new('RGBA',(s,s)); sq.paste(out,((s-out.width)//2,(s-out.height)//2)); print(a,b)
    sq.resize((360,360),Image.LANCZOS).save(f'{OUT}/launch-{a}-logo.webp',quality=90,method=6)
