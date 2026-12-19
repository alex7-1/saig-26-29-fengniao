'use strict'
const nacl=require('tweetnacl')
const rnd=()=>{const nonce=new Uint8Array(24);globalThis.crypto.getRandomValues(nonce);return nonce}
function chars(s){if(!/^[a-f0-9]{64}$/.test(s))throw Error('联机码无效');return Uint8Array.from(s.match(/../g),v=>parseInt(v,16))}
function seal(data,key){
 const nonce=rnd(),cipher=nacl.secretbox(new TextEncoder().encode(JSON.stringify(data)),nonce,chars(key))
 const out=new Uint8Array(24+cipher.length);out.set(nonce);out.set(cipher,24);return out
}
function unseal(raw,key){
 if(raw.length<41)throw Error('联机已结束')
 const clear=nacl.secretbox.open(raw.subarray(24),raw.subarray(0,24),chars(key))
 if(!clear)throw Error('联机已结束')
 return JSON.parse(new TextDecoder().decode(clear))
}
module.exports={seal,unseal}
