# 景観設計 D0: 比較画像の合成（artifacts/landscape-d0 の PNG から docs/landscape-d0 へ）
import sys
from PIL import Image,ImageDraw,ImageFont
A='artifacts/landscape-d0';O=sys.argv[1] if len(sys.argv)>1 else 'docs/images/issue122-landscape-d0'
F=lambda n:ImageFont.truetype('/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf',n)
REAL='現状（実際の生成結果・本番の描画）';MOCK='提案（手動配置のモックアップ／生成結果ではない）'
def tile(path,w,label,mock):
  im=Image.open(path).convert('RGB').resize((w,w*9//16),Image.NEAREST);d=ImageDraw.Draw(im)
  f=F(max(12,w//48));tw=d.textlength(label,font=f);pad=4
  d.rectangle([0,0,tw+2*pad,f.size+2*pad],fill=(150,60,40) if mock else (40,60,70));d.text((pad,pad),label,fill='white',font=f);return im
def sheet(rows,cols,cells,title,out,w=640,head=None):
  th=40;rh=w*9//16+30;W=Image.new('RGB',(cols*(w+8)+8,th+rows*rh+8),(246,244,237));d=ImageDraw.Draw(W);d.text((10,8),title,fill=(40,45,40),font=F(22))
  for i,c in enumerate(cells):
    if c is None:continue
    x=8+(i%cols)*(w+8);y=th+(i//cols)*rh;d.text((x,y+2),c[0],fill=(40,45,40),font=F(16));W.paste(tile(c[1],w,c[2],c[3]),(x,y+24))
  W.save(out,optimize=True);print(out,W.size)
eras=[('1 黎明期',30,'1-dawn'),('2 定住期',330,'2-village'),('3 発展期',3030,'3-town'),('4 衰退期',4330,'4-decline'),('5 再興期',9930,'5-revival')]
cells=[]
for n,y,k in eras:
  cells.append((f'{n} · {y}年 · 現状',f'{A}/real-0-{y}.png',REAL,False));cells.append((f'{n} · {y}年 · 提案',f'{A}/mock-river-{k}.png',MOCK,True))
sheet(5,2,cells,'川辺（seed 255・温帯林）同じ地形・同じ視点：現状と提案',f'{O}/compare-river.png')
cells=[(f'{n} · {y}年',f'{A}/mock-river-{k}.png',MOCK,True) for n,y,k in eras]+[('別の道：都市化しない（農村のまま 3030年）',f'{A}/mock-river-3b-rural.png',MOCK,True)]
sheet(3,2,cells,'川辺の時代の移り変わり（提案・手動配置のモックアップ）',f'{O}/eras-river.png')
cells=[(f'{y}年',f'{A}/real-0-{y}.png',REAL,False) for y in [330,1030,3030,4330,6030,9930]]
sheet(2,3,cells,'現状：1000年以降ほとんど変わらない（4330年は、4313年に文明全体の人口が約3割減った直後）',f'{O}/current-river.png',w=420)
