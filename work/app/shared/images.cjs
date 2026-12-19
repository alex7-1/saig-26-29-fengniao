'use strict'
function imageAddress(encoded,media='image/jpeg'){
 if(!['image/jpeg','image/png','image/webp'].includes(media)||!encoded)throw Error('图片格式不支持')
 return 'data:'+media+';base64,'+encoded
}
module.exports={imageAddress}
