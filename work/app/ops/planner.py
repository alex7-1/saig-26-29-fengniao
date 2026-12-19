"""Short-lived, single-owner creative jobs. No request logs or on-disk queue."""
import hashlib, hmac, http.client, json, re, socket, ssl, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HOST = 'fengniao.jidingding.cn'
ORIGIN = 'https://' + HOST
PUBLIC = '/_owner/planning'
WORK = '/studio-worker'
FIELDS = {'topic', 'need', 'style', 'width', 'depth', 'height', 'guests', 'consent'}
clock = time.monotonic
digest = lambda s: hashlib.sha256(s.encode()).hexdigest()

def owner(cookie):
    if not re.fullmatch(r'__Secure-owner-bird=[A-Za-z0-9_-]{43}', cookie):
        return False
    # Verify against the original product login on every action, including reads.
    conn = http.client.HTTPSConnection(HOST, timeout=9)
    try:
        conn.sock = ssl.create_default_context().wrap_socket(
            socket.create_connection(('127.0.0.1',443),timeout=9),server_hostname=HOST)
        conn.request('POST','/_owner/check',b'{}',{'Cookie':cookie,'Origin':ORIGIN,'Content-Type':'application/json'})
        r = conn.getresponse()
        return r.status == 200 and json.loads(r.read(1024)).get('ok') is True
    finally:
        conn.close()

class Queue:
    def __init__(self):
        self.lock = threading.Condition()
        self.last = -100
        self.jobs = {}
        self.ready = False
        self.seen = {}

    def clean(self):
        now = clock()
        for key,j in list(self.jobs.items()):
            if now > j['until']:
                del self.jobs[key]
            elif j['state']=='running' and now-j['beat']>65:
                self.end(j,{'error':'电脑连接中断，请重新生成'})
        self.seen = {k:v for k,v in self.seen.items() if v>now}

    def end(self,j,result):
        j.update(state='done',result=result,until=clock()+600)
        j.pop('data',None)
        self.lock.notify_all()

    def worker(self,b):
        with self.lock:
            self.clean()
            self.last = clock()
            op = b.get('op')
            if op=='next':
                self.ready = b.get('ready') is True
                if not self.ready: return {}
                deadline = clock()+16
                while True:
                    self.clean()
                    for k,j in self.jobs.items():
                        if j['state']=='queued':
                            j.update(state='running',beat=clock(),until=clock()+1800)
                            return dict(id=k,kind=j['kind'],data=j.pop('data'))
                    left = deadline-clock()
                    if left<=0: return {}
                    self.lock.wait(left)
            j = self.jobs.get(b.get('id'))
            if not j or j['state']!='running': return {'stop':True}
            j['beat'] = clock()
            if op=='finish':
                self.end(j,b['result'])
            return {'ok':True}

    def phone(self,b,sid):
        with self.lock:
            self.clean()
            op,key = b.get('op'), b.get('id','')
            live = clock()-self.last<43 and self.ready
            if op=='status': return {'online':live}
            if not re.fullmatch('[a-f0-9-]{36}',key): return {'error':'请重新发起'}
            j = self.jobs.get(key)
            if j and j['sid']!=sid: return {'error':'请用原登录窗口查看'}
            if op=='start' and not j:
                if not live: return {'error':'本人电脑离线，请检查电脑网络和登录'}
                if key in self.seen: return {'error':'任务已结束，请重新发起'}
                if any(t['state']!='done' for t in self.jobs.values()):return {'error':'电脑正在创作，请稍后再试'}
                data=b.get('data')
                if b.get('kind') not in ('consult','design','scene') or not isinstance(data,dict) or set(data)!=FIELDS or data['consent'] is not True:
                    return {'error':'请先确认公开创作范围'}
                if len(self.seen)>=100:return {'error':'请稍后再试'}
                while len(self.jobs)>=3: del self.jobs[next(iter(self.jobs))]
                self.seen[key]=clock()+2400
                self.jobs[key]=dict(sid=sid,state='queued',until=clock()+55,data=data,kind=b['kind'])
                self.lock.notify_all()
                return {'state':'queued'}
            if not j: return {'error':'任务已到期，请重新生成'}
            if op=='stop':
                del self.jobs[key]
                self.lock.notify_all()
                return {'ok':True}
            if op=='read' and j['state']!='done':
                self.lock.wait_for(lambda:j['state']=='done' or key not in self.jobs,timeout=10)
            if key not in self.jobs: return {'error':'已停止创作'}
            return j.get('result',{'state':j['state']})

class Handler(BaseHTTPRequestHandler):
    def log_message(self,*a): pass
    def reply(self,status,data):
        buf=json.dumps(data,ensure_ascii=False,separators=(',',':')).encode()
        self.send_response(status)
        self.send_header('Content-Type','application/json; charset=utf-8')
        self.send_header('Cache-Control','private, no-store')
        self.send_header('Content-Length',str(len(buf)))
        self.end_headers()
        self.wfile.write(buf)
    def do_POST(self):
        try:
            size=int(self.headers.get('Content-Length',0))
            if self.headers.get('Content-Type')!='application/json' or size<=0: return self.reply(400,{})
            if self.path==WORK:
                if not hmac.compare_digest(digest(self.headers.get('X-Worker','')),self.server.worker_hash): return self.reply(404,{})
                if size>32*1024*1024:return self.reply(413,{})
                return self.reply(200,self.server.queue.worker(json.loads(self.rfile.read(size))))
            if self.path!=PUBLIC or self.headers.get('Origin')!=ORIGIN or size>60000:return self.reply(403,{})
            cookie=self.headers.get('Cookie','')
            if not self.server.verify(cookie):return self.reply(401,{})
            return self.reply(200,self.server.queue.phone(json.loads(self.rfile.read(size)),digest(cookie)))
        except (BrokenPipeError,ConnectionResetError):pass
        except Exception:self.reply(503,{})

class Service(ThreadingHTTPServer):
    def handle_error(self,*a): pass
    def service_actions(self):
        with self.queue.lock:self.queue.clean()

if __name__=='__main__':
    srv=Service(('127.0.0.1',31827),Handler)
    srv.queue=Queue()
    srv.worker_hash=Path(__file__).with_name('worker.sha256').read_text().strip()
    assert re.fullmatch('[a-f0-9]{64}',srv.worker_hash)
    srv.verify=owner
    srv.serve_forever(3)
