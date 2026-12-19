from fontTools.ttLib import TTFont
from fontTools import subset
from pathlib import Path
import sys
here=Path(__file__).resolve().parents[1]
out=here.parent/'cache'/'type'
out.mkdir(parents=True,exist_ok=True)
font=TTFont(here/'fonts'/'Hui.ttf',recalcTimestamp=False)
# GB2312 level one, common signs and product vocabulary. No order data.
chars=set(range(32,255))|set(range(0x2000,0x2070))|set(range(0x3000,0x3040))|set(range(0xff00,0xffef))
for a in range(0xb0,0xd8):
    for b in range(0xa1,0xff):
        try:chars.add(ord(bytes([a,b]).decode("gb2312")))
        except UnicodeError:pass
for folder in [here/'studio',here/'shared']:
    for f in folder.iterdir():
        if f.suffix in {'.js','.jsx','.cjs'}:chars.update(map(ord,f.read_text('utf-8')))
chars.update(map(ord,'㎡Ⅲ℃●□✓←↑→↓※壹贰叁肆伍陆柒捌玖拾佰仟零整圆角分厘槐澜篆瓷苇霁扉萤漾苔栖涟漪樟'))
# High-frequency print and exhibition terms that otherwise require the
# full fallback font, even for a short material description.
chars.update(map(ord,'写真裱板覆哑膜桁架绷布喷绘镀锌铝塑背胶亚克力雪弗板楞纸瓦楞烫箔覆裱装帧裁切压痕裹边展架桁梁桩柱锚栓桦木榫卯拼缝帆布易拉宝绶带拱门桔梗霓虹'))
opts=subset.Options()
opts.layout_features=[]
opts.name_IDs=['*']
opts.hinting=False
opts.recalc_timestamp=False
subs=subset.Subsetter(options=opts)
subs.populate(unicodes=chars)
subs.subset(font)
font['glyf'].padding=4
font.flavor='woff'
font.save(out/'bird-regular.woff')
print('regular glyphs',len(font.getBestCmap()),(out/'bird-regular.woff').stat().st_size)
full=TTFont(here/'fonts'/'Hui.ttf',recalcTimestamp=False)
full.flavor='woff'
full.save(out/'bird-extended.woff')
print('extended glyphs',len(full.getBestCmap()),(out/'bird-extended.woff').stat().st_size)
