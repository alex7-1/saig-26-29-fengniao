'use strict'
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const {DatabaseSync}=require('node:sqlite')
const {exhibition,market,press,challenge,report,signature,themes,catalog,codeRX}=require('../shared/design.cjs')
const {readData,units}=require('../shared/audit.cjs')
const {pointView,originBytes}=require('./media.cjs')
const {template,floor}=require('./floors.cjs')
const hash=val=>crypto.createHash('sha256').update(val).digest('hex')
const sign=()=>crypto.randomBytes(32).toString('hex')
const uid=()=>crypto.randomUUID()
const fail=(status,message)=>{throw Object.assign(Error(message),{status})}
const check=(condition,hint)=>{if(!condition)fail(400,hint||'内容不完整，请检查后再试')}
const text=(v,max=100)=>typeof v==='string'&&v.length<=max&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v)
const num=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max
const integer=(v,min,max)=>Number.isInteger(v)&&num(v,min,max)
const byID=(p,point)=>p.items.find(i=>i.id===point)||fail(404,'该点位已调整，请刷新')
const proof=async(pass,salt)=>new Promise((resolve,reject)=>crypto.scrypt(pass,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024},(e,r)=>e?reject(e):resolve(r)))
function ensure(p,assets){
 check(p&&typeof p==='object'&&Object.hasOwn(themes,p.theme)&&p.layoutVersion===1)
 check(p.drill===undefined||typeof p.drill==='boolean')
 for(const k of ['kind','title','venue','eventDate','note','client','brief','concept','route','schedule','checks','origin']){
   check(text(p[k],['kind','title','venue','eventDate','origin','client'].includes(k)?60:12000),'文字过长或无效')
 }
 check(integer(p.width,1000,300000)&&integer(p.depth,1000,300000)&&integer(p.height,800,40000),'请核对场地长宽和净高')
 check(integer(p.guests,1,1000000),'请核对到场人数')
 check(Array.isArray(p.frame)&&p.frame.length===4&&p.frame.every(v=>num(v,0,1))&&p.frame[2]>.01&&p.frame[3]>.01&&p.frame[0]+p.frame[2]<=1.00001&&p.frame[1]+p.frame[3]<=1.00001,'底图范围无效')
 if(![null,'hall','court'].includes(p.photo))assets.check(p.photo)
 if(p.floor)assets.check(p.floor)
 if(p.scene){assets.check(p.scene.id);check(text(p.scene.key,180000))}
 check(num(p.view?.base,5,95)&&num(p.view?.span,5,140)&&num(p.view?.center,0,100)&&num(p.view?.zoom,.2,1.35),'视角参数无效')
 check(Array.isArray(p.blocks)&&p.blocks.length<=80&&p.blocks.every(b=>text(b.name,24)&&['x','y','w','h'].every(k=>num(b[k],0,300000))&&b.w>=1&&b.h>=1),'请核对留空区')
 check(Array.isArray(p.items)&&p.items.length<=300,'最多 300 个点位')
 const ids=new Set(),codes=new Set()
 for(const i of p.items){
   check(codeRX.test(i.id)&&codeRX.test(i.code)&&text(i.id,20)&&text(i.code,20),'编号只用汉字、字母、数字、横线或下划线')
   check(!ids.has(i.id.toLowerCase())&&!codes.has(i.code.toLowerCase()),'点位或物料编号重复')
   ids.add(i.id.toLowerCase());codes.add(i.code.toLowerCase())
   check(Object.hasOwn(catalog,i.kind)&&units.includes(i.unit)&&[0,90].includes(i.rot)&&integer(i.ink,0,2),'请核对物料和单位')
   for(const k of ['name','unit','material','place','price','rate','word'])check(text(i[k],['name','place','material'].includes(k)?160:k==='word'?500:40),i.id+' 请核对物料文字和价格，过长内容可移至方案文字')
   for(const k of ['w','h','foot','qty'])check(integer(i[k],1,k==='qty'?999999:30000),'请核对宽高、数量和占地')
   check(integer(i.x,-300000,600000)&&integer(i.y,-300000,600000)&&num(i.bleed,1,50),'请核对位置和出血')
   if(i.art){
     const m=assets.meta(i.art.id)
     check(['art'].includes(m.kind)&&['width','height','format','vector'].every(k=>m[k]===i.art[k]),'请重新导入设计稿')
     check([i.art.cx??.5,i.art.cy??.5].every(n=>num(n,0,1)))
   }
   if(i.ref)assets.check(i.ref.id)
 }
 if(p.original){
   try{p.original=(({materials,quote,summary})=>({materials,quote,summary}))(readData({version:1,title:p.title,points:[],prices:[],...p.original}))}
   catch{fail(400,'原报价内容不完整或单格过长')}
 }
 const payload=JSON.stringify(p)
 check(Buffer.byteLength(payload)<3000000,'项目内容过大')
 return payload
}
function open(home,mode){
 fs.mkdirSync(home,{recursive:true})
 const db=new DatabaseSync(path.join(home,'workspace.sqlite'))
 db.exec(`PRAGMA foreign_keys=ON;PRAGMA journal_mode=WAL;PRAGMA synchronous=FULL;PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS member(id INTEGER PRIMARY KEY,name TEXT NOT NULL UNIQUE,salt TEXT,proof BLOB,created INTEGER);
 CREATE TABLE IF NOT EXISTS project(id TEXT PRIMARY KEY,owner INTEGER NOT NULL REFERENCES member(id),rev INTEGER NOT NULL,created INTEGER,updated INTEGER,archived INTEGER DEFAULT 0);
 CREATE INDEX IF NOT EXISTS own ON project(owner,updated);
 CREATE TABLE IF NOT EXISTS history(id TEXT NOT NULL REFERENCES project(id) ON DELETE CASCADE,rev INTEGER,at INTEGER,data TEXT NOT NULL,PRIMARY KEY(id,rev));
 CREATE TABLE IF NOT EXISTS asset(id TEXT PRIMARY KEY,owner INTEGER NOT NULL REFERENCES member(id),kind TEXT NOT NULL,created INTEGER,meta TEXT,preview BLOB,raw BLOB);
 CREATE TABLE IF NOT EXISTS event(id TEXT PRIMARY KEY,pid TEXT NOT NULL REFERENCES project(id) ON DELETE CASCADE,point TEXT,sig TEXT,at INTEGER,asset TEXT,count INTEGER,auto TEXT,reason TEXT,metrics TEXT,status TEXT,note TEXT,reviewed INTEGER, UNIQUE(pid,point,at));
 CREATE INDEX IF NOT EXISTS checked ON event(pid,point,at);
 CREATE TABLE IF NOT EXISTS approvals(id INTEGER PRIMARY KEY,event TEXT REFERENCES event(id) ON DELETE CASCADE,status TEXT,note TEXT,at INTEGER);
 `)
 function tx(fn){db.exec('BEGIN IMMEDIATE');try{let r=fn();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}
 function assets(owner){
  const get=(id,field)=>{
    check(text(id,50))
    const row=db.prepare('SELECT '+field+' FROM asset WHERE owner=? AND id=?').get(owner,id)
    if(!row)fail(404,'图片不存在，请重新导入')
    return row
  }
  return {
    add(kind,part){
      if(kind==='art'){
        const same=db.prepare("SELECT id FROM asset WHERE owner=? AND kind='art' AND COALESCE(raw,preview)=? AND meta=? LIMIT 1").get(owner,part.raw,JSON.stringify(part.meta))
        if(same)return {id:same.id,...part.meta}
      }
      const id=uid()
      db.prepare('INSERT INTO asset VALUES(?,?,?,?,?,?,?)').run(id,owner,kind,Date.now(),JSON.stringify(part.meta),part.preview,part.raw===part.preview?null:part.raw)
      return {id,...part.meta}
    },
    check:id=>template(id)||get(id,'id'),
    meta:id=>{const r=get(id,'meta,kind');return {...JSON.parse(r.meta),kind:r.kind}},
    preview:id=>template(id)?floor(id):Buffer.from(get(id,'preview').preview),
    raw:id=>{const a=get(id,'COALESCE(raw,preview) AS val');return Buffer.from(a.val)}
  }
 }
 function existing(owner,id){
  const row=db.prepare('SELECT p.*,h.data FROM project p JOIN history h ON p.id=h.id AND p.rev=h.rev WHERE p.owner=? AND p.id=?').get(owner,id)
  if(!row)fail(404,'找不到这个项目')
  return {...row,data:JSON.parse(row.data)}
 }
 function list(owner){
  return db.prepare('SELECT p.*,h.data FROM project p JOIN history h ON p.id=h.id AND p.rev=h.rev WHERE p.owner=? ORDER BY p.updated DESC,p.rowid ASC').all(owner).map(({data,owner,...r})=>{
   const p=JSON.parse(data),summary=report(p),records=latest(r.id,p)
   return {...r,title:p.title,kind:p.kind,venue:p.venue,photo:p.photo,theme:p.theme,origin:p.origin,eventDate:p.eventDate,qty:p.items.length,amount:summary.reference?.gross,issue:summary.primary.length,sample:!!p.sample,drill:!!p.drill,done:Object.values(records).filter(v=>v.status==='done').length}
  })
 }
 function create(owner,data){
    const value=ensure(data,assets(owner)),id=uid(),at=Date.now()
    db.prepare('INSERT INTO project(id,owner,rev,created,updated) VALUES(?,?,1,?,?)').run(id,owner,at,at)
    db.prepare('INSERT INTO history VALUES(?,1,?,?)').run(id,at,value)
    return existing(owner,id)
 }
 function save(owner,id,rev,p){
    const value=ensure(p,assets(owner))
    return tx(()=>{
      const old=existing(owner,id)
      if(old.archived)fail(409,'先恢复项目再编辑')
      if(rev!==old.rev)fail(409,'有新版本，请刷新后再修改')
      if(value===JSON.stringify(old.data))return old
      const at=Date.now()
      db.prepare('UPDATE project SET rev=rev+1,updated=? WHERE id=?').run(at,id)
      db.prepare('INSERT INTO history VALUES(?,?,?,?)').run(id,rev+1,at,value)
      return existing(owner,id)
    })
 }
 function versions(owner,id,rev){
    const now=existing(owner,id)
    if(rev){
      let row=db.prepare('SELECT * FROM history WHERE id=? AND rev=?').get(id,rev)
      if(!row)fail(404,'版本不存在')
      return JSON.parse(row.data)
    }
    return db.prepare("SELECT rev,at,json_extract(data,'$.title') title,json_array_length(json_extract(data,'$.items')) count FROM history WHERE id=? ORDER BY rev DESC LIMIT 100").all(id)
 }
 function archive(owner,id,value){
   const prev=existing(owner,id)
   if(value==='delete'){
     check(prev.archived===1,'请先归档')
     return tx(()=>{
       db.prepare('DELETE FROM project WHERE owner=? AND id=?').run(owner,id)
       collect(owner,Date.now()-86400000)
       return {ok:true}
     })
   }
   db.prepare('UPDATE project SET archived=? WHERE owner=? AND id=?').run(value?1:0,owner,id)
   return {ok:true}
 }
 function collect(owner,cutoff){
   const used=new Set(db.prepare('SELECT e.asset FROM event e JOIN project p ON p.id=e.pid WHERE p.owner=?').all(owner).map(o=>o.asset))
   for(const r of db.prepare('SELECT h.data FROM history h JOIN project p ON p.id=h.id WHERE p.owner=?').iterate(owner)){
     const p=JSON.parse(r.data);used.add(p.photo);used.add(p.floor);used.add(p.scene?.id)
     for(const i of p.items){used.add(i.art?.id);used.add(i.ref?.id)}
   }
   const del=db.prepare('DELETE FROM asset WHERE owner=? AND id=?')
   for(const r of db.prepare('SELECT id FROM asset WHERE owner=? AND created<?').all(owner,cutoff))if(!used.has(r.id))del.run(owner,r.id)
 }
 function make(base){
    const p=base==='press'?press():base==='court'?market():exhibition()
    if(['suite','plan'].includes(mode)&&p.origin!=='press')p.floor=p.origin+'-map'
    return p
 }
 function seed(owner){
    if(process.env.FN_EMPTY==='1')return
    if(mode==='press'){create(owner,press());return}
    const a=make('hall'),b=make('court')
    if(mode==='quote'){b.original=challenge(b);b.title='花市报价核对';a.title='开幕展报价单'}
    const second=create(owner,b),first=create(owner,a)
    if(first.updated===second.updated)db.prepare('UPDATE project SET updated=updated-1 WHERE id=?').run(second.id)
 }
 async function auth(action,name,pass,owner,old){
   const who=(name||'').trim().toLowerCase()
   check(/^[A-Za-z0-9_\u4e00-\u9fff-]{2,24}$/.test(who),'账号用 2 到 24 个汉字、字母或数字')
   check(typeof pass==='string'&&pass.trim().length>=10&&pass.length<=128,'密码至少 10 位')
   const member=db.prepare('SELECT * FROM member WHERE name=? AND id!=1').get(who)
   if(action==='register'){
    if(member||who==='本机')fail(409,'账号名已使用')
    const salt=sign(),val=await proof(pass,salt)
    return tx(()=>{
     if(db.prepare('SELECT id FROM member WHERE name=?').get(who))fail(409,'账号名已使用')
     const id=db.prepare('INSERT INTO member(name,salt,proof,created) VALUES(?,?,?,?)').run(who,salt,val,Date.now()).lastInsertRowid
     seed(id);return {id,name:who}
    })
   }
   if(action==='change')check(member?.id===owner&&text(old,128),'请重新登录')
   const actual=await proof(action==='change'?old:pass,member?.salt||sign())
   if(!member||!crypto.timingSafeEqual(actual,member.proof))fail(400,'账号或密码不正确')
   if(action==='change'){
     const salt=sign(),val=await proof(pass,salt)
     db.prepare('UPDATE member SET salt=?,proof=? WHERE id=?').run(salt,val,owner)
   }
   return {id:member.id,name:who}
 }
 function history(row,point){
   const i=byID(row.data,point),sig=hash(signature(row.data,i))
   return db.prepare('SELECT * FROM event WHERE pid=? AND point=? ORDER BY at DESC LIMIT 60').all(row.id,point).map(e=>({...e,current:e.sig===sig,metrics:JSON.parse(e.metrics),approvals:db.prepare('SELECT status,note,at FROM approvals WHERE event=? ORDER BY at DESC LIMIT 20').all(e.id)}))
 }
 function latest(pid,p){
  const out=Object.create(null),wanted=new Map(p.items.map(i=>[i.id,hash(signature(p,i))]))
  for(const e of db.prepare('SELECT id,point,at,asset,count,status,auto,reason,note,reviewed,sig FROM event WHERE pid=? ORDER BY at DESC').iterate(pid)){
   if(out[e.point]||!wanted.has(e.point))continue
   if(wanted.get(e.point)!==e.sig){out[e.point]={status:'pending',reason:'点位有变，请重新打卡',at:e.at,previous:true,count:0};continue}
   out[e.point]=e
  }
  return out
 }
 function review(row,b){
   const rec=latest(row.id,row.data)[b.point]
   check(rec&&rec.id===b.id&&!rec.previous,'已有更新，请重新选择这次打卡')
   check(['done','pending','missing','wrong'].includes(b.status)&&text(b.note,140))
   if(b.status==='done'&&rec.count<byID(row.data,b.point).qty)fail(400,'数量未齐，请补齐后重新打卡')
   const at=Date.now()
   return tx(()=>{
    db.prepare('UPDATE event SET status=?,note=?,reviewed=? WHERE id=?').run(b.status,b.note,at,rec.id)
    db.prepare('INSERT INTO approvals(event,status,note,at) VALUES (?,?,?,?)').run(rec.id,b.status,b.note,at)
    return latest(row.id,row.data)
   })
 }
 async function submit(row,point,count,photo,clientSig,valid=()=>true){
   const p=row.data,i=byID(p,point),files=assets(row.owner)
   const sig=hash(signature(p,i))
   if(row.archived||clientSig&&sig!==clientSig)fail(409,'点位已更新，请刷新后重拍')
   check(integer(count,0,999999),'请核对现场数量')
   const matcher=require('./matcher.cjs')
   let result
   const ref=await pointView(p,i,files,false)
   result=await matcher.inspect(ref,photo.preview)
   if(result.metrics&&result.status!=='done'&&p.photo){
    const empty=await matcher.inspect(originBytes(p,files),photo.preview)
    const m=empty.metrics
    if(m&&((m.similarity>.93&&m.delta<.10)||(m.delta<.035&&m.color>.93&&m.similarity>.75)))result={...result,status:'missing',reason:'与空场相似，请确认是否漏装'}
   }
   const duplicate=db.prepare('SELECT e.point FROM event e JOIN asset a ON a.id=e.asset WHERE e.pid=? AND e.point<>? AND a.preview=? ORDER BY e.at DESC LIMIT 1').get(row.id,point,photo.preview)
   if(duplicate&&result.status!=='missing'){
     result={...result,status:result.status==='wrong'?'wrong':'pending',reason:'与 '+duplicate.point+' 使用同一张照片，请核对点位'}
   }
   if(count<i.qty)result={...result,status:'missing',reason:'少 '+(i.qty-count)+' 件，需补齐'}
   if(count>i.qty)result={...result,status:'pending',reason:'多 '+(count-i.qty)+' 件，需复核'}
   if(!valid())fail(403,'本次联机已结束')
   const current=existing(row.owner,row.id)
   if(current.archived||sig!==hash(signature(current.data,byID(current.data,point))))fail(409,'点位已变化，请刷新后重拍')
   return tx(()=>{
    const pic=files.add('site',photo),id=uid(),last=db.prepare('SELECT MAX(at) t FROM event WHERE pid=? AND point=?').get(row.id,point)
    const at=Math.max(Date.now(),(last?.t||0)+1)
    db.prepare('INSERT INTO event VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)').run(id,row.id,point,sig,at,pic.id,count,result.status,result.reason,JSON.stringify(result.metrics),result.status,'',null)
    return {id,status:result.status,reason:result.reason,at}
   })
 }
 if(!db.prepare('SELECT id FROM member WHERE id=1').get())tx(()=>{
  db.prepare('INSERT INTO member(id,name,created) VALUES(1,?,?)').run('本机',Date.now());seed(1)
 })
 return {assets,existing,list,create:(o,p)=>tx(()=>create(o,p)),save,versions,archive,auth,history,latest,review,submit,close:()=>db.close(),make}
}
module.exports={open,fail,check,hash,sign,uid,byID,ensure}
