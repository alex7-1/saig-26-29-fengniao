import relay
from uuid import uuid4
d=relay.Service()
def call(op,k='',e='',b=b''):
    return d.api(op,k,e,b,'test')
msg=b'r'*91
code,r=call('create',b=msg)
assert code==201
owner=r['owner'];link=r['link']
assert call('read',link)==(200,msg)
assert call('next',link)[0]==410
assert call('read',owner)[0]==410
assert call('post',link,'bad',msg)[0]==400
uid=str(uuid4())
assert call('post',link,uid,msg)[0]==201
assert call('post',link,uid,msg)[0]==200
assert call('ack',link,uid)[0]==410
assert call('next',owner)==(200,(uid,msg))
assert call('ack',owner,uid)[0]==200
assert call('next',owner)[0]==204
assert call('post',link,uid,msg)[0]==200
assert call('next',owner)[0]==204
assert call('replace',owner,b=msg*2)[0]==200
assert call('read',link)==(200,msg*2)
assert call('close',link)[0]==410
assert call('close',owner)[0]==200
assert call('read',link)[0]==410
r=call('create',b=msg)[1]
d.by_owner[r['owner']]['until']=0
d.clean()
assert not d.by_link and not d.by_owner
print('role, queue, replay, expiry, revocation ok')
