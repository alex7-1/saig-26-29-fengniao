'use strict'
const os=require('node:os'),http=require('node:http'),path=require('node:path'),fs=require('node:fs')
const QR=require('qrcode'),sharp=require('sharp')
const {sign,hash,check,fail,byID}=require('./store.cjs')
const {signature}=require('../shared/design.cjs')
const {picture,pointView}=require('./media.cjs')
const {seal,unseal}=require('../shared/transport.cjs')
function network(){
 const list=Object.values(os.networkInterfaces()).flat().filter(a=>!a.internal&&a.family==='IPv4'&&/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address)).map(a=>a.address)
 return [...new Set(list)].sort((a,b)=>Number(b.startsWith('192.168'))-Number(a.startsWith('192.168')))
}
function bridge(store,web,headers,input){
 let live=null
 const stop=()=>{if(!live)return;const s=live;live=null;clearTimeout(s.timer);s.server.close();s.server.closeAllConnections();s.replay.clear()}
 const valid=s=>live===s&&Date.now()<s.until
 async function detail(row){
   const interfaces=network()
   if(!live||!valid(live)||live.pid!==row.id||live.owner!==row.owner)return {enabled:false,interfaces}
   const {link,until,address}=live
   return {enabled:true,interfaces,address,until,link,qr:await QR.toDataURL(link,{width:360,margin:3,errorCorrectionLevel:'M',color:{dark:'#211f1b',light:'#ffffffff'}})}
 }
 async function start(row,address){
   check(network().includes(address)||process.env.FN_TEST==='1'&&address==='127.0.0.1','请先接入可信的局域网')
   check(!row.archived&&row.data.items.length>0,'请先添加点位')
   stop()
   let s={owner:row.owner,pid:row.id,address,key:sign(),until:Date.now()+4*3600000,replay:new Set(),receipts:new Map(),inflight:0}
   const server=http.createServer(async(req,res)=>{
    headers(res)
    const send=(status,v)=>{if(res.destroyed)return;res.writeHead(status,{'Content-Type':'application/octet-stream'});res.end(v)}
    if(!valid(s)||req.headers.host!==s.host||req.headers.origin&&req.headers.origin!=='http://'+s.host)return send(403)
    if(req.method==='GET'){
      const hit={'/':['field.html','text/html; charset=utf-8'],'/field.js':['field.js','text/javascript; charset=utf-8'],'/field.css':['field.css','text/css; charset=utf-8'],'/bird.svg':['bird.svg','image/svg+xml']}[req.url]
      if(!Array.isArray(hit))return send(404)
      res.writeHead(200,{'Content-Type':hit[1]});return res.end(fs.readFileSync(path.join(web,hit[0])))
    }
    if(req.method!=='POST'||req.url!=='/field'||req.headers['content-type']!=='application/octet-stream')return send(404)
    if(s.inflight>=8)return send(429)
    s.inflight++
    try{
      const data=await input(req,16000000)
      if(!valid(s))return send(410)
      const nonce=data.subarray(0,24).toString('hex')
      if(s.replay.has(nonce))return send(409)
      let b
      try{b=unseal(data,s.key)}catch{return send(403)}
      if(s.replay.size>20000)s.replay.delete(s.replay.values().next().value)
      s.replay.add(nonce)
      const row=store.existing(s.owner,s.pid)
      if(row.archived)return send(410)
      const p=row.data,records=store.latest(row.id,p)
      let r
      if(b.action==='list'){
        r={title:p.title,venue:p.venue,drill:!!p.drill,until:s.until,rev:row.rev,items:p.items.map(i=>{
         const ev=records[i.id]
         return {id:i.id,code:i.code,name:i.name,place:i.place,qty:i.qty,w:i.w,h:i.h,material:i.material,sig:hash(signature(p,i)),status:ev?.status||'missing',count:ev?.count||0,reason:ev?.note||ev?.reason||'',at:ev?.at}
        })}
      }else if(b.action==='ref'){
        const i=byID(p,b.point),buf=await pointView(p,i,store.assets(s.owner))
        r={image:(await sharp(buf).resize(680,680,{fit:'inside',withoutEnlargement:true}).jpeg().toBuffer()).toString('base64')}
      }else if(b.action==='submit'){
        check(typeof b.photo==='string'&&b.sig&&b.sig===hash(signature(p,byID(p,b.point))),'点位有变，请刷新重拍')
        const key=hash(JSON.stringify([b.ticket||b.request,b.point,b.sig,b.count,hash(b.photo)]))
        if(!s.receipts.has(key)){
          if(s.receipts.size>8192)s.receipts.delete(s.receipts.keys().next().value)
          s.receipts.set(key,picture(Buffer.from(b.photo,'base64'),'site').then(photo=>
            store.submit(row,b.point,b.count,photo,b.sig,()=>valid(s))
          ).catch(e=>{s.receipts.delete(key);throw e}))
        }
        r=await s.receipts.get(key)
      }else return send(404)
      if(valid(s))send(200,seal({ok:true,r,request:b.request},s.key));else send(410)
    }catch(e){if(valid(s))send(200,seal({ok:false,error:e.status?e.message:'请重新拍照'},s.key));else send(410)}
    finally{s.inflight--}
   })
   s.server=server;server.requestTimeout=45000;server.headersTimeout=14000;server.maxConnections=36
   await new Promise((ok,no)=>{server.once('error',()=>no(Object.assign(Error('无法开启局域网，请检查网络'),{status:409})));server.listen(0,address,ok)})
   s.host=address+':'+server.address().port
   s.link='http://'+s.host+'/#'+s.key
   live=s
   s.timer=setTimeout(()=>{if(s===live)stop()},s.until-Date.now())
   return detail(row)
 }
 return {start,stop,detail,forProject:id=>live?.pid===id}
}
module.exports={bridge,network}
