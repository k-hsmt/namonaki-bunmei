# 撮った年ごとの画像を一枚に並べる: python3 prototypes/townscape-d1/sheet.py <dir> <out> [prefix]
import sys,glob,os
from PIL import Image,ImageDraw
d,out=sys.argv[1],sys.argv[2];pre=sys.argv[3] if len(sys.argv)>3 else 'y'
fs=sorted(glob.glob(os.path.join(d,pre+'[0-9]*.png')))
ims=[Image.open(f).resize((640,360),Image.NEAREST) for f in fs]
W=Image.new('RGB',(1280,380*((len(ims)+1)//2)),'white');g=ImageDraw.Draw(W)
for i,(f,im) in enumerate(zip(fs,ims)):
    x,y=(i%2)*640,(i//2)*380;W.paste(im,(x,y+20));g.text((x+6,y+4),'year '+str(int(os.path.basename(f)[len(pre):-4])),fill='black')
W.save(out)
