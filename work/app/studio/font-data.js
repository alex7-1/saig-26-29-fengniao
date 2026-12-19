import {unzlibSync} from 'fflate'
// fontkit asks for the glyf table for each character it embeds. Decode the
// bundled WOFF once, preserving all glyph bytes and original table checksums.
// The result is a conventional in-memory TrueType font. No user font input.
export function unpackType(input){
 const source=new DataView(input.buffer,input.byteOffset,input.byteLength)
 const bad=()=>{throw Error('字体文件不完整，请刷新后重试')}
 if(input.length<44||source.getUint32(0)!==0x774f4646||source.getUint32(4)!==0x00010000||source.getUint32(8)!==input.length)bad()
 const n=source.getUint16(12),length=source.getUint32(16)
 if(n<1||n>128||length<12+16*n||length>24000000||input.length<44+20*n||length%4)bad()
 const bytes=new Uint8Array(length),out=new DataView(bytes.buffer)
 const power=Math.floor(Math.log2(n)),search=16*(2**power)
 out.setUint32(0,source.getUint32(4));out.setUint16(4,n)
 out.setUint16(6,search);out.setUint16(8,power);out.setUint16(10,16*n-search)
 let pos=12+16*n,head=0
 for(let k=0;k<n;k++){
   const j=44+20*k,d=12+16*k,tag=source.getUint32(j),offset=source.getUint32(j+4),compressed=source.getUint32(j+8),original=source.getUint32(j+12)
   if(offset<44+20*n||offset+compressed>input.length||compressed>original||pos+original>length)bad()
   const fragment=input.subarray(offset,offset+compressed)
   if(original===compressed)bytes.set(fragment,pos)
   else{
     const decoded=unzlibSync(fragment,{out:bytes.subarray(pos,pos+original)})
     if(decoded.byteLength!==original)bad()
     if(decoded.buffer!==bytes.buffer)bytes.set(decoded,pos)
   }
   if(tag===0x68656164){if(original<12)bad();head=pos;out.setUint32(head+8,0)}
   let sum=0
   for(let v=pos;v<pos+original;v+=4)sum=(sum+out.getUint32(v))>>>0
   if(sum!==source.getUint32(j+16))bad()
   out.setUint32(d,tag);out.setUint32(d+4,sum);out.setUint32(d+8,pos);out.setUint32(d+12,original)
   pos+=Math.ceil(original/4)*4
 }
 if(!head||pos!==length)bad()
 let sum=0
 for(let v=0;v<length;v+=4)sum=(sum+out.getUint32(v))>>>0
 out.setUint32(head+8,(0xb1b0afba-sum)>>>0)
 return bytes
}
