// All monetary operations use integer cents. Dimensions are in whole millimetres.
const labels={points:'点位清单',materials:'物料清单',prices:'价目表',quote:'原报价',summary:'报价汇总',
 id:'点位号',sku:'物料码',place:'位置',name:'物料名',unit:'单位',w:'宽度',h:'高度',area:'总面积',qty:'数量',price:'未税单价',rate:'税率',net:'未税金额',tax:'税额',gross:'含税合计',upper:'大写金额'};
const schema={points:['id','place','sku','w','h','qty'],materials:['id','sku','w','h','qty'],prices:['sku','name','unit','price','rate'],quote:['id','sku','area','qty','price','rate','net','tax','gross'],summary:['net','tax','gross','upper']};
const units=['㎡','件','项','套','个','块','张','台','支','组','次','箱','批'];
const clean=s=>String(s??'').trim();
const dec=(s,d=2)=>{
 const t=clean(s);
 if(t.length>24||!(/^\d+(\.\d+)?$/).test(t))return null;
 const [a,b='']=t.split('.');
 return b.length>d?null:BigInt(a+b.padEnd(d,'0'));
};
const fmt=(v,d=2,short=false)=>{
 if(v===null||v===undefined)return '';
 let a=String(v<0n?-v:v).padStart(d+1,'0');
 if(d)a=a.slice(0,-d)+'.'+a.slice(-d);
 if(short&&d)a=a.replace(/0+$/,'').replace(/\.$/,'');
 return (v<0n?'-':'')+a;
};
const cents=x=>dec(x);
const money=v=>fmt(v);
const round=(v,n)=>(v+n/2n)/n;
const limit=99999999999999n;
function caps(v){
 if(v==null||v<0n||v>limit)return '';
 const han='零壹贰叁肆伍陆柒捌玖',a=String(v/100n);
 let text='',gap=false;
 const groups=a.padStart(12,'0').match(/.{4}/g);
 groups.forEach((part,i)=>{
  if(!Number(part)){gap=!!text;return}
  if(text&&(gap||part[0]==='0'))text+='零';
  let inner='',zero=false;
  for(let j=0;j<4;j++){
   const n=Number(part[j]);
   if(n){inner+=(zero?'零':'')+han[n]+['仟','佰','拾',''][j];zero=false}
   else zero=!!inner;
  }
  text+=inner+['亿','万',''][i];gap=false;
 });
 text=(text||'零')+'元';
 const j=Number(v/10n%10n),f=Number(v%10n);
 if(!j&&!f)return text+'整';
 if(j)text+=han[j]+'角';
 else if(v>=100n)text+='零';
 if(f)text+=han[f]+'分';
 return text;
}
function sameCaps(s,v){
 const norm=t=>clean(t).replace(/\s/g,'').replace(/^人民币/,'').replace(/圆/g,'元').replace(/正$/,'整').replace(/角整$/,'角');
 return !!caps(v)&&norm(s)===norm(caps(v));
}
function amounts(n,rate){
 const t=round(n*rate,10000n);
 return {net:money(n),tax:money(t),gross:money(n+t)};
}
const validCode=s=>/^[A-Z0-9_\-.\u4e00-\u9fff]{1,20}$/i.test(clean(s));
const key=r=>clean(r.id)+'|'+clean(r.sku);
function calc(m,p){
 if(!m||!p)return null;
 const q=dec(m.qty,0),w=dec(m.w,0),h=dec(m.h,0),v=dec(p.price),r=dec(p.rate),sqm=p.unit==='㎡';
 if(!q||q>999999n||v===null||v>99999999999n||r===null||r>10000n||!units.includes(p.unit))return null;
 if(sqm&&(!w||!h||w>999999n||h>999999n))return null;
 const a=sqm?w*h*q:null;
 const net=sqm?round(a*v,1000000n):q*v;
 return {id:clean(m.id),sku:clean(m.sku),area:sqm?fmt(a,6,true):'',qty:String(q),price:money(v),rate:fmt(r,2,true),...amounts(net,r)};
}
function sumRows(rows){
 if(!rows.length||rows.some(x=>!x))return null;
 const o={};
 for(const k of ['net','tax','gross']){
  const vs=rows.map(x=>cents(x[k]));
  if(vs.includes(null))return null;
  o[k]=money(vs.reduce((a,b)=>a+b,0n));
 }
 o.upper=caps(cents(o.gross));
 return o;
}
function readData(d){
 if(d?.version!==1||typeof d.title!=='string'||d.title.length>60)throw Error('文件格式不符');
 const model={version:1,title:d.title};
 function row(t,r){
  const o={};
  for(const k of schema[t]){
   if(!r||typeof r[k]!=='string'||r[k].length>(k==='upper'?100:['name','place','material'].includes(k)?160:40))throw Error(labels[t]+'字段不符');
   o[k]=r[k];
  }
  return o;
 }
 for(const t in schema){
  if(t==='summary'){model[t]=row(t,d[t]);continue}
  if(!Array.isArray(d[t])||d[t].length>500)throw Error(labels[t]+'需在500行内');
  model[t]=d[t].map(r=>row(t,r));
 }
 return model;
}
function audit(d){
 const issues=[],index={},invalid=new Set();
 const add=(table,i,field,title,got,want,k,ref)=>{
  const row=table==='summary'?null:d[table][i],id=ref?.id??row?.id??(table==='summary'?'total':row?.sku??'');
  const uid=table+'.'+clean(id)+'.'+field;
  issues.push({table,i,field,title,got:clean(got)||'空白',want:clean(want)||'空白',key:k??(row?key(row):''),id:clean(id),uid});
 };
 for(const t of ['prices','points','materials','quote']){
  const map=index[t]=new Map(), bySku=t==='prices';
  if(!d[t].length&&(bySku||t==='points'))add(t,-1,'empty','缺少'+labels[t],'空表','至少一行','');
  d[t].forEach((r,i)=>{
   const k=bySku?clean(r.sku):key(r);
   let ok=true;
   for(const f of bySku?['sku']:['id','sku'])if(!validCode(r[f])){
    add(t,i,f,labels[f]+'无效',r[f],'中英文、数字或 - _ .'); ok=false;
   }
   if(!ok){invalid.add(r);return}
   if(map.has(k)){
    add(t,i,'duplicate',bySku?'物料码重复':'点位与物料重复',bySku?k:k.split('|').join(' · '),'每组仅一行');
    invalid.add(r);invalid.add(map.get(k).r);
   }else map.set(k,{r,i});
  });
 }
 const priceOf=r=>index.prices.get(clean(r.sku))?.r;
 function check(t,i,f,condition,hint){
  const r=t==='summary'?d.summary:d[t][i];
  if(!condition){add(t,i,f,labels[f]+'无效',r[f],hint);invalid.add(r)}
  return condition;
 }
 function number(t,i,r,f,digits,min,max,hint){
  const v=dec(r[f],digits);
  return check(t,i,f,v!==null&&v>=min&&v<=max,hint);
 }
 function checkPrice(t,i,p){
  number(t,i,p,'price',2,0n,99999999999n,'0 至 999999999.99');
  number(t,i,p,'rate',2,0n,10000n,'0 至 100，最多两位小数');
 }
 d.prices.forEach((p,i)=>{
  check('prices',i,'name',!!clean(p.name),'填写物料名');
  check('prices',i,'unit',units.includes(p.unit),'请选择单位');
  checkPrice('prices',i,p);
 });
 for(const t of ['points','materials','quote'])d[t].forEach((r,i)=>{
  const p=priceOf(r);
  if(t==='points'){
   check(t,i,'place',!!clean(r.place),'填写位置');
   if(!p&&validCode(r.sku)){add(t,i,'sku','缺少定价',r.sku,'在价目表补录');invalid.add(r)}
  }
  number(t,i,r,'qty',0,1n,999999n,'1 至 999999 的整数');
  if(t==='quote'){
   checkPrice(t,i,r);
   for(const f of ['net','tax','gross'])number(t,i,r,f,2,0n,limit,'非负金额，最多两位小数');
   if(p?.unit==='㎡')number(t,i,r,'area',6,1n,999999999999999999n,'正数，最多六位小数');
   else if(p&&clean(r.area)!=='')check(t,i,'area',false,'按件计费需留空');
  }else if(p){
   for(const f of ['w','h'])if(p.unit==='㎡')number(t,i,r,f,0,1n,999999n,'正整数毫米，最多六位');
   else if(clean(r[f]))check(t,i,f,false,'按件计费需留空');
  }
  if(t!=='points'&&validCode(r.id)&&validCode(r.sku)&&!index.points.has(key(r)))add(t,i,'extra','点位表外项目',r.id+' · '+r.sku,'核实点位或删行');
 });
 function totals(t,r,i){
  for(const f of ['net','tax','gross'])number(t,i,r,f,2,0n,limit,'非负金额，最多两位小数');
 }
 totals('summary',d.summary,0);
 function compare(t,i,f,x,y,places=2,title){
  if(dec(x,places)!==null&&dec(y,places)!==null&&dec(x,places)!==dec(y,places)){
   const suffix=f==='rate'?'%':f==='area'?' ㎡':['w','h'].includes(f)?' mm':'';
   add(t,i,f,title||labels[f]+'不符',clean(x)+suffix,clean(y)+suffix);
  }
 }
 function compute(t,r,i){
  const p=priceOf(r);
  if(invalid.has(r)||!p||invalid.has(p))return null;
  const row=calc(r,p);
  if(row&&cents(row.gross)>limit){add(t,i,'gross','金额超限',row.gross,'小于一万亿元');return null}
  return row;
 }
 const rows=d.points.map((r,i)=>{
  const k=key(r),p=priceOf(r),ref=compute('points',r,i),m=index.materials.get(k),q=index.quote.get(k);
  if(validCode(r.id)&&validCode(r.sku)&&index.points.get(k)?.i===i){
   for(const [t,item] of [['materials',m],['quote',q]])if(!item)add(t,-1,'missing',t==='quote'?'报价漏项':'物料漏项','未列入',clean(r.place)+' · '+(p?.name||r.sku),k,r);
   if(m){
    for(const f of ['w','h','qty'])if(f==='qty'||p?.unit==='㎡')compare('materials',m.i,f,m.r[f],r[f],0);
   }
   if(q&&ref){
    for(const f of ['qty','area','price','rate'])compare('quote',q.i,f,q.r[f],ref[f],f==='qty'?0:f==='area'?6:2);
   }
  }
  return {k,r,i,p,ref,m,q};
 });
 const ml=d.materials.map((r,i)=>compute('materials',r,i));
 const byPoint=new Map(rows.map(x=>[x.k,x.ref]));
 d.quote.forEach((r,i)=>{
  const ref=byPoint.get(key(r));
  if(!ref)return;
  for(const f of ['net','tax','gross'])compare('quote',i,f,r[f],ref[f],2,'行'+labels[f]+'不符');
 });
 const reference=sumRows(rows.map(x=>x.ref)),material=sumRows(ml),quoted=sumRows(d.quote);
 for(const [t,s] of [['points',reference],['materials',material]])if(s&&!s.upper)add(t,-1,'gross','合计超限',s.gross,'小于一万亿元','');
 if(reference)for(const f of ['net','tax','gross'])compare('summary',0,f,d.summary[f],reference[f],2,labels[f]+'与应报不符');
 const upper=caps(cents(d.summary.gross));
 if(reference?.upper&&!sameCaps(d.summary.upper,cents(reference.gross)))add('summary',0,'upper','大写金额不符',d.summary.upper,reference.upper);
 else if(upper&&!sameCaps(d.summary.upper,cents(d.summary.gross)))add('summary',0,'mismatch','大写与小写不一致',d.summary.upper,'先核对含税合计');
 const valid=reference&&reference.upper?reference:null;
 const usable=valid&&!issues.some(x=>x.table==='points'||x.table==='prices');
 // Keep independent edits visible. If an unchanged total only disagrees because a line changed, label the dependency separately.
 if(quoted&&reference)for(const f of ['net','tax','gross']){
   if(cents(d.summary[f])===cents(reference[f])&&cents(quoted[f])!==cents(reference[f]))
     add('summary',0,'sum'+f,labels[f]+'与逐行和不符',quoted[f],'先核对明细');
 }
 for(const x of issues)x.related=x.table==='summary'&&(x.field.startsWith('sum')||x.field==='mismatch');
 const primary=issues.filter(x=>!x.related),related=issues.filter(x=>x.related);
 return {issues,primary,related,rows,reference:valid,material,ml,quoted,upper,usable};
}
if(typeof module!=='undefined')module.exports={audit,readData,calc,sumRows,caps,cents,money,dec,fmt,labels,units,schema,sameCaps};
