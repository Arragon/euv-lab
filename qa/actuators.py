"""Simulate an external driver, with feedback coming only from separate acquisition."""
import json,os,secrets,socket,subprocess,tempfile,time,urllib.request,threading
from pathlib import Path
from playwright.sync_api import sync_playwright
os.chdir(Path(__file__).resolve().parents[1])
Path('scratch').mkdir(exist_ok=True)
config,ingest,token=[secrets.token_urlsafe(24) for _ in range(3)]
with socket.socket() as s:
 s.bind(('127.0.0.1',0));port=s.getsockname()[1]
root='http://127.0.0.1:'+str(port)
inputs=json.loads(Path('fixtures/lab-run.json').read_text())['frames'][0]['inputs']
state={'interlock':'open','echo':False,'offset':1}
stop=threading.Event()
errors=[]
with tempfile.TemporaryDirectory() as d:
 calls=Path(d)/'calls'
 driver=Path(d)/'driver.mjs'
 driver.write_text("""import {appendFileSync} from 'node:fs'
export const writable=['inputs.x','inputs.seed']
export function dispatch(q){
 appendFileSync(process.env.CALLS,JSON.stringify(q)+'\\n')
 return {requestId:q.requestId,accepted:true}
}
""")
 def post_frames():
  n=0
  while not stop.is_set():
   try:
    f={'seq':n,'timeNs':str(time.time_ns()),'inputs':dict(inputs),'ppNs':500,
       'actuators':{'x':inputs['x'],'interlock':state['interlock']}}
    if state['echo'] and calls.exists():
     q=json.loads(calls.read_text().splitlines()[-1])
     f['actuators']['requestId']=q['requestId']
     for key,value in q['values'].items():f['inputs'][key[7:]]=value
     f['actuators']['x']=f['inputs']['x']+state['offset']
    data={'format':'euv-run/1','id':'mock-device','source':'device','inputVersion':'5.2.0','clock':'UTC','offsetNs':'0','toleranceNs':'10','frames':[f]}
    r=urllib.request.Request(root+'/v1/frames',data=json.dumps(data).encode(),headers={'Content-Type':'application/json','Authorization':'Bearer '+ingest})
    with urllib.request.urlopen(r,timeout=4) as res:assert res.status==200
    n+=1
   except Exception as e:
    if n:errors.append(str(e))
   stop.wait(.35)
 service=subprocess.Popen(['node','connect/gateway.mjs'],env={**os.environ,'CONFIG_TOKEN':config,'ACTUATOR_TOKEN':token,'INGEST_TOKEN':ingest,
  'ACTUATOR_MODULE':str(driver),'PORT':str(port),'LAB_DB':':memory:','LIVE_RUN':'mock-device','CALLS':str(calls)})
 worker=threading.Thread(target=post_frames,daemon=True);worker.start()
 try:
  with sync_playwright() as pm:
   browser=pm.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--disable-webgl'])
   p=browser.new_page(viewport={'width':1152,'height':720},accept_downloads=True)
   p.on('pageerror',lambda e:errors.append(str(e)))
   p.set_default_timeout(20000)
   click=p.click;wait=p.wait_for_function
   p.goto(root);wait('!!window.EUVConfig')
   click('[data-source=live]');click('#sourceSetup');p.select_option('#adapter','gateway');click('#useSource')
   wait("EUVConfig.state().control?.kind==='device'")
   click('#configOpen')
   assert not p.locator('[data-field="inputs.y"]').count()
   p.fill('[data-field="inputs.x"]','33');click('#cfgPreview')
   assert p.is_visible('#cfgAuth')
   assert p.evaluate("document.querySelector('.cfgFoot').scrollWidth<=document.querySelector('.cfgFoot').clientWidth")
   click('#cfgApply')
   assert not calls.exists() and p.is_visible('#cfgMessage.wrong')
   p.fill('#cfgToken',token);click('#cfgApply');p.wait_for_selector('#cfgDone:enabled')
   assert '回读超时' in p.inner_text('#cfgList'),p.inner_text('#cfgMessage')
   assert p.input_value('#cfgToken')==''
   print('PASS accepted without a new matching frame stays unconfirmed')
   state['echo']=True
   click('#cfgRetry');p.wait_for_selector('#cfgDone:enabled')
   assert '回读偏差' in p.inner_text('#cfgList') and '34 µrad' in p.inner_text('#cfgList')
   state['offset']=0
   click('#cfgRetry');p.wait_for_selector('#cfgDone:enabled')
   assert '已确认 1 / 1' in p.inner_text('#cfgMessage')
   assert len(calls.read_text().splitlines())==1
   with p.expect_download() as res:click('#cfgReceipt')
   assert token not in res.value.path().read_text() and token not in str(p.evaluate("({...localStorage})"))
   click('#cfgDone');state['interlock']='blocked'
   wait("EUVConfig.state().control?.kind==='readonly'")
   p.evaluate("EUVConfig.stage({format:'euv-lab/config@1',name:'联锁试验',values:{'inputs.x':22,'schupp.S1.theta':89}})")
   click('#cfgPreview')
   assert p.is_disabled('#cfgApply') and '下发受限' in p.inner_text('#cfgList')
   assert p.evaluate("EUVConfig.state().calibration['schupp.S1.theta']")==90
   assert not errors,errors
   print('PASS deviation, retry without resending, tokens, interlock and partial selection guard')
   browser.close()
 finally:
  stop.set();worker.join(timeout=6);service.terminate();service.wait(timeout=6)
