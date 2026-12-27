# 複数の試作を同じ年で横に並べる: python3 prototypes/townscape-d1/compare3.py <dir> <out> <yearsCSV> <modesCSV> [labelsCSV] [width]
import sys,os
from PIL import Image,ImageDraw
d,out,years,modes=sys.argv[1:5];modes=modes.split(',');names=(sys.argv[5] if len(sys.argv)>5 else ','.join(modes)).split(',')
pw=int(sys.argv[6]) if len(sys.argv)>6 else 640;ph=pw*9//16
ys=[int(y) for y in years.split(',')]
W=Image.new('RGB',(pw*len(modes),20+(ph+20)*len(ys)),'white');g=ImageDraw.Draw(W)
for j,n in enumerate(names):g.text((j*pw+6,4),n,fill='black')
for i,y in enumerate(ys):
    for j,m in enumerate(modes):
        im=Image.open(os.path.join(d,f'{m}-y{y:05d}.png')).resize((pw,ph),Image.NEAREST)
        W.paste(im,(j*pw,20+i*(ph+20)+18));g.text((j*pw+6,20+i*(ph+20)+4),f'year {y}',fill='black')
W.convert('P',palette=Image.ADAPTIVE,colors=200).save(out,optimize=True)
