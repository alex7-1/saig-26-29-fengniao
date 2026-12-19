"""Short-lived, opaque field packets. No access logs, cookies, file store or account API."""
import base64, json, os, re, secrets, time
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import urlsplit
from collections import OrderedDict, deque

WEB='https://fengniao.jidingding.cn'
PORT=31826
LIFE=2*60*60
LIMIT=32*1024*1024
MAX_PER=12*1024*1024
ROOMS=100
PART=2440000
def token():return secrets.token_urlsafe(27)
def now():return time.monotonic()
class Service:
    def __init__(self):
        self.by_owner={}
        self.by_link={}
        self.throttle={}
    def remove(self,r):
        self.by_owner.pop(r['owner'],None)
        self.by_link.pop(r['link'],None)
    def clean(self):
        for r in list(self.by_owner.values()):
            if now()>=r['until']:self.remove(r)
        for k,t in list(self.throttle.items()):
            if t[-1]<now()-60:self.throttle.pop(k,None)
    def size(self,r):
        return len(r['board'])+sum(len(v) for v in r['queue'].values())
    def used(self):return sum(map(self.size,self.by_owner.values()))
    def api(self,op,key,entry,body,peer):
        self.clean()
        if op=='create':
            if len(self.by_owner)>=ROOMS:return 503,{'error':'full'}
            if len(self.throttle)>500:return 429,{'error':'rate'}
            stamps=self.throttle.setdefault(peer,deque())
            while stamps and now()-stamps[0]>60:stamps.popleft()
            if len(stamps)>=16:return 429,{'error':'rate'}
            if len(body)<30 or len(body)>PART:return 413,{'error':'too-large'}
            if self.used()+len(body)>LIMIT:return 503,{'error':'full'}
            r=dict(owner=token(),link=token(),board=body,until=now()+LIFE,queue=OrderedDict(),recent=deque(maxlen=150))
            stamps.append(now()); self.by_owner[r['owner']]=r;self.by_link[r['link']]=r
            return 201,dict(owner=r['owner'],link=r['link'],ttl=LIFE)
        if op not in ('read','post','next','ack','close','replace'):return 404,{'error':'request'}
        r=(self.by_link if op in ('read','post') else self.by_owner).get(key)
        if not r:return 410,{'error':'expired'}
        if op=='read':return 200,r['board']
        if op=='post':
            if not re.fullmatch('[a-z0-9-]{36}',entry) or len(body)<30:return 400,{'error':'request'}
            if entry in r['queue'] or entry in r['recent']:return 200,{'ok':True}
            if len(r['queue'])>=120 or self.used()+len(body)>LIMIT or self.size(r)+len(body)>MAX_PER:return 503,{'error':'busy'}
            r['queue'][entry]=body
            return 201,{'ok':True}
        if op=='next':
            if not r['queue']:return 204,None
            eid=next(iter(r['queue']))
            return 200,(eid,r['queue'][eid])
        if op=='ack':
            if entry in r['queue']:r['recent'].append(entry);del r['queue'][entry]
            return 200,{'ok':True}
        if op=='replace':
            if len(body)<30:return 400,{'error':'request'}
            if self.used()+len(body)-len(r['board'])>LIMIT:return 503,{'error':'full'}
            r['board']=body
            return 200,{'ok':True}
        if op=='close':
            self.remove(r)
            return 200,{'ok':True}
service=Service()
class Handler(BaseHTTPRequestHandler):
    server_version='Fengniao'
    sys_version=''
    def log_message(self,*a):pass
    def answer(self,status,data):
        kind='application/json'
        self.send_response(status)
        if isinstance(data,tuple):
            self.send_header('X-Entry',data[0]);data=data[1]
        if isinstance(data,bytes):body=data;kind='application/octet-stream'
        elif data is None:body=b''
        else:body=json.dumps(data).encode()
        self.send_header('Cache-Control','no-store')
        self.send_header('Content-Type',kind)
        self.send_header('Content-Length',str(len(body)))
        self.send_header('Connection','close')
        self.end_headers()
        if body:self.wfile.write(body)
    def do_GET(self):
        if self.path=='/field/v1/health':return self.answer(200,{'service':'fengniao','ok':True})
        self.answer(404,None)
    def do_POST(self):
        if self.headers.get('Origin')!=WEB or self.headers.get('X-Workshop')!='field-1':return self.answer(403,None)
        if not re.fullmatch('/field/v1/[a-z]+',self.path):return self.answer(404,None)
        op=self.path.rsplit('/',1)[1]
        try:n=int(self.headers.get('Content-Length','0'))
        except ValueError:return self.answer(400,None)
        if n<0 or n>PART:return self.answer(413,dict(error='too-large'))
        if n and op not in ('create','replace','post'):return self.answer(400,None)
        data=self.rfile.read(n)
        if len(data)!=n:return self.answer(400,None)
        k=self.headers.get('X-Session','')
        eid=self.headers.get('X-Entry','')
        peer=self.headers.get('X-Fn-Peer','local')[:64]
        self.answer(*service.api(op,k,eid,data,peer))
class Local(HTTPServer):
    request_queue_size=36
    def get_request(self):
        conn,address=super().get_request()
        conn.settimeout(4)
        return conn,address
    def service_actions(self):service.clean()
    def handle_error(self,request,client_address):pass
if __name__=='__main__':Local(('127.0.0.1',PORT),Handler).serve_forever(1)
