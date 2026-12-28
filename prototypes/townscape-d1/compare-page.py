# 撮影済みの画像（shots.mjs）と各年の集計から、D1/D2/D3 を見比べる1枚のHTMLを作る。
# python3 prototypes/townscape-d1/compare-page.py <summary.txt> <out.html>
#   summary.txt の各行: "<worldId> <mode> <year> <JSON>"（試作の年ごとの集計）
import sys, json, base64, io
from PIL import Image

summ, out = sys.argv[1:3]
WORLDS = [('L1_temperate_forest-19', '温帯林（seed 255）'), ('L1_tundra-17', 'ツンドラ（seed 418）')]
MODES = ['d1', 'd2', 'd3']
data = {}
for line in open(summ, encoding='utf8'):
    w, m, y, js = line.split(' ', 3)
    data.setdefault(w, {}).setdefault(m, {})[int(y)] = json.loads(js)
years = sorted(next(iter(next(iter(data.values())).values())).keys())
imgs = {}
for w, _ in WORLDS:
    for m in MODES:
        for y in years:
            im = Image.open(f'artifacts/townscape-d1/{w}/{m}-y{y:05d}.png').convert('RGB').resize((320, 180), Image.NEAREST)
            b = io.BytesIO(); im.save(b, 'PNG', optimize=True)
            imgs[f'{w}|{m}|{y}'] = 'data:image/png;base64,' + base64.b64encode(b.getvalue()).decode()
payload = json.dumps({'worlds': WORLDS, 'modes': MODES, 'years': years, 'summary': data, 'img': imgs}, ensure_ascii=False)
html = open(__file__.replace('compare-page.py', 'compare-page.html'), encoding='utf8').read().replace('/*DATA*/null', payload)
open(out, 'w', encoding='utf8').write(html)
print(out, len(html))
