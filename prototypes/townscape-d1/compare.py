# 前回試作と今回試作を同じ年で左右に並べる: python3 prototypes/townscape-d1/compare.py <dir> <out> <yearsCSV> <left> <right> [labels]
import sys,os
from PIL import Image,ImageDraw
d,out,years,L,R=sys.argv[1:6];names=(sys.argv[6] if len(sys.argv)>6 else f'{L},{R}').split(',')
ys=[int(y) for y in years.split(',')]
W=Image.new('RGB',(1280,20+380*len(ys)),'white');g=ImageDraw.Draw(W)
g.text((6,4),names[0],fill='black');g.text((646,4),names[1],fill='black')
for i,y in enumerate(ys):
    for j,m in enumerate([L,R]):
        im=Image.open(os.path.join(d,f'{m}-y{y:05d}.png')).resize((640,360),Image.NEAREST)
        W.paste(im,(j*640,20+i*380+18));g.text((j*640+6,20+i*380+4),f'year {y}',fill='black')
W.convert('P',palette=Image.ADAPTIVE,colors=160).save(out,optimize=True)
