import os, subprocess,urllib.request, secrets,time,json,socket
from pathlib import Path
services=[]
def read(url,**opts):
 with urllib.request.urlopen(urllib.request.Request(url,**opts),timeout=5) as r:return json.load(r)
def launch(**opts):
 with socket.socket() as sock:
  sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
 env={**os.environ,'PORT':str(port),'LAB_DB':':memory:',**opts}
 services.append(subprocess.Popen(['node','connect/gateway.mjs'],env=env))
 root='http://127.0.0.1:'+str(port)
 for i in range(75):
  try: read(root+'/v1/history');break
  except OSError:time.sleep(.08)
 return root,env
try:
 orig,env=launch(INGEST_TOKEN=secrets.token_urlsafe(30),LIVE_RUN='fixture-84-12')
 bridge,other=launch(MODEL_MODULE='./connect/model-example.mjs',SOLVER_URL=orig+'/v1/model')
 for i in range(2):
  send=subprocess.run(['node','connect/ingest.mjs'],env=env,check=True,text=True,capture_output=True)
  assert send.stdout.count('added '+str(1-i))==12
 frames=json.load(open('fixtures/lab-run.json'))
 assert read(orig+'/v1/history?id=fixture-84-12')==frames
 assert read(orig+'/v1/stream')['run']==frames
 first=frames['frames'][0]
 req=dict(timeNs=first['timeNs'],format='euv-model/1',requestId='loopback-test',inputVersion='5.2.0',inputs=first['inputs'],ppNs=first['ppNs'])
 out=read(bridge+'/v1/model',data=json.dumps(req).encode(),headers={'Content-Type':'application/json'})
 assert out['requestId']==req['requestId'] and out['outputs']!=first['outputs']
 assert out==read(orig+'/v1/model',data=json.dumps(req).encode(),headers={'Content-Type':'application/json'})
 assert len(out['measurements'])==8 and out['scene']['kind']=='plasma'
 print('PASS · two independent local gateway processes, CLI ingestion, history identity, replay, duplicate batch and HTTP solver adapter')
finally:
 for p in services:p.terminate();p.wait(timeout=4)
