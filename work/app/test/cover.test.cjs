'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
test('中英文标点、引号、手动断行与组合字符',async()=>{
 const {breakAt}=await import('../studio/titles.js')
 assert.deepEqual(breakAt('二十四纸，共成一鸢',4),['二十四纸，','共成一鸢'])
 assert.deepEqual(breakAt('江风书市。',4),['江风书市。'])
 assert.deepEqual(breakAt('一起拾光！来吧',4),['一起拾光！','来吧'])
 assert.deepEqual(breakAt('蓝印纸坊，\n一点春光',4),['蓝印纸坊，','一点春光'])
 assert.deepEqual(breakAt('Fold! Again',2.52),['Fold!','Again'])
 assert.deepEqual(breakAt('你好\r\n纸鸢',5),['你好','纸鸢'])
 assert.deepEqual(breakAt('一二三四五六七八九十',4),['一二三四','五六七八九十'])
 assert.deepEqual(breakAt('',4),[])
 for(const name of ['看《纸鸢》','观展「晴空」','飞得更高…更远','一二三四。？！下','四季书屋（春）']){
  const rows=breakAt(name,3,3)
  assert.equal(rows.join(''),name)
  assert(rows.length<=3&&!rows.some(v=>/^[？！。，」）》…]|[（《「]$/u.test(v)))
 }
 assert.deepEqual(breakAt('👩‍🎨绘画',2),['👩‍🎨','绘画'])
})
test('主图底色只跟随明确配色与当前选择，不改其他物料',async()=>{
 const {keyVisual,mainBackground,backgroundFor}=await import('../studio/planning.js')
 const base={items:[{kind:'desk',print:false,ink:2},{kind:'poster',print:true,ink:1},{kind:'main',print:true,ink:0}]}
 for(const s of ['米白纸底，靛蓝和朱砂红，少量松石绿','主图用米白色背景','纸色底','用米白色作为底色'])assert.equal(backgroundFor(s),1)
 for(const s of ['',null,'不要米白纸底','米白字','黑底米白字','避开米白色背景','米白纸底，改成红底'])assert.equal(backgroundFor(s),null)
 const pick=mainBackground(base,backgroundFor('米白纸底'))
 assert.equal(keyVisual(pick).ink,1)
 assert.equal(pick.items[0],base.items[0]);assert.equal(pick.items[1],base.items[1])
 assert.equal(keyVisual(base).ink,0)
 assert.equal(mainBackground(base,null),base)
 assert.equal(keyVisual({items:base.items.slice(0,2)}),base.items[1])
 assert.equal(keyVisual({items:[]}),undefined)
 for(const v of ['0','1','2'])assert.equal(keyVisual(mainBackground(pick,backgroundFor('米白纸底',v))).ink,Number(v))
})
