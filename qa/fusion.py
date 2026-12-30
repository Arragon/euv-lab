"""Desktop user journey with virtual devices, model provider, UTC filters and independent windows."""
import os,socket,time,subprocess,urllib.request,json
from pathlib import Path
from playwright.sync_api import sync_playwright
os.chdir(Path(__file__).resolve().parents[1])
Path('scratch').mkdir(exist_ok=True)
with socket.socket() as sk:
 sk.bind(('127.0.0.1',0));port=sk.getsockname()[1]
url='http://127.0.0.1:'+str(port)
proc=subprocess.Popen(['node','connect/gateway.mjs'],env={**os.environ,'PORT':str(port),'LAB_DB':':memory:','LIVE_RUN':'','MODEL_MODULE':''})
try:
 for _ in range(60):
  try:
   with urllib.request.urlopen(url+'/v1/history') as r:assert r.status==200
   break
  except OSError:time.sleep(.1)
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--disable-webgl'])
  p=b.new_page(viewport={'width':1440,'height':900},accept_downloads=True)
  errors=[]
  p.on('pageerror',lambda e: errors.append(str(e)))
  p.set_default_timeout(6500)
  click,wait,attr=p.click,p.wait_for_function,p.get_attribute
  def start():
   p.goto(url);p.wait_for_selector('#sourceMode')
  def snap(title):
   p.wait_for_timeout(200);p.screenshot(path='scratch/'+title+'.png')
   assert not errors,errors
  def panel():
   if not p.is_visible('#dataBar'):click('#clockOpen')
  def close():
   if p.is_visible('#dataBar'):click('#clockOpen')
  def pos():
   p.wait_for_timeout(150)
   return p.evaluate("""['#space','#timeDeck','#point','#metrics','#sourceMode','#sensors'].map(s=>{const r=document.querySelector(s).getBoundingClientRect();return [s,r.x,r.y,r.width,r.height]})""")
  def number():return int(p.input_value('#recordRail'))
  def bounds():return [int(attr('#recordRail',i)) for i in ('min','max')]
  def signature(s):return p.locator(s).first.evaluate("e=>e.toDataURL()")
  def check():
   assert not errors,errors
   assert p.evaluate('document.body.scrollWidth<=innerWidth')
  start()
  for w,h in [(1280,720),(1366,768),(1440,900),(1920,1080)]:
   p.set_viewport_size(dict(width=w,height=h))
   base=pos()
   click('[data-source=live]');wait("document.querySelector('#stamp').dataset.ns")
   click('#recordPlay')
   panel();check()
   assert p.locator('#mini').bounding_box()['x']<80
   after=pos()
   assert after==base,(w,base,after)
   close();click('[data-source=sim]')
  p.set_viewport_size(dict(width=1440,height=900))
  # The generator can acquire two additional gates without changing the main frame.
  click('#gateOpen');click('#gatePreset');p.keyboard.press('Escape')
  click('[data-source=live]');close()
  wait("document.querySelector('#epdscope').dataset.shot==='810001'||+document.querySelector('#epdscope').dataset.shot>810001")
  click('#pcams .miniPop')
  wait("document.querySelector('[data-window=PCAM] canvas[data-time]')?.dataset.time==='2021'")
  snapshot=lambda:p.evaluate("[...document.querySelectorAll('#timeImages canvas,#pcams canvas,#epdscope')].map(el=>[el.dataset.shot,+el.dataset.time,el.dataset.missing])")
  sample=snapshot()
  assert len(set(x[0] for x in sample))==1 and [x[1] for x in sample]==[2000,2000,2021,2021,2021] and not any(x[2] for x in sample),sample
  wait("Number(document.querySelector('#epdscope').dataset.shot)>"+sample[0][0])
  assert [x[1] for x in snapshot()]==[2000,2000,2021,2021,2021]
  click('#recordPlay');click('#gateOpen');click('#gateReset');p.keyboard.press('Escape')
  click('#layoutToggle');click('#clearWindows');click('[data-source=sim]')
  click('[data-source=replay]');p.set_input_files('#runFile','fixtures/midnight.json')
  wait("document.querySelector('#recordRail').max==='23'")
  panel();snap('v8-clock')
  p.fill('#since','2026-01-01T23:59:58');p.fill('#until','2026-01-02T00:00:02');click('#timeFilter button')
  assert bounds()==[6,14] and number()==6,(bounds(),number())
  click('#next10');assert number()==14
  click('#back10');assert number()==6
  click('#future');assert number()==7
  click('#starTime');click('#zoomIn');assert bounds()[1]-bounds()[0]<8
  click('#zoomBack');assert bounds()==[6,14]
  click('#allFrames');assert bounds()==[0,23]
  p.fill('#since','2027-01-01T23:59:58');click('#timeFilter button')
  assert bounds()==[0,23] and p.inner_text('#rangeError')
  p.select_option('#timeMarks',index=1);assert bounds()==[6,14] and number()==7
  click('#dataBar .barPin');click('#showDelta');assert p.is_visible('#dataBar')
  assert '质量异常' in p.inner_text('#compareRows')
  click('#showDelta')
  a=p.locator('#dataBar .barGrip').bounding_box();x=a['x']+22;y=a['y']+10
  p.mouse.move(x,y);p.mouse.down();p.mouse.move(x+235,y+65,steps=5);p.mouse.up()
  assert p.locator('#dataBar').bounding_box()['x']>180
  click('#dataBar .barPin');click('[data-layer=source]');assert not p.is_visible('#dataBar')
  p.reload();p.wait_for_selector('#sourceMode');click('[data-source=replay]')
  wait("document.querySelector('#recordRail').max==='23'")
  panel();p.select_option('#timeMarks',index=1);assert bounds()==[6,14] and number()==7
  click('#allFrames')
  tr=p.locator('#track').bounding_box();x=tr['x'];y=tr['y']+25
  p.mouse.move(x+100,y);p.mouse.down();p.mouse.move(x+350,y,steps=4);p.mouse.up()
  assert 0<bounds()[0]<bounds()[1]<23
  click('#allFrames');p.fill('#recordRail','5');close()
  assert p.is_visible('#sampleResults') and 'P1 超时差' in p.inner_text('#sampleQuality')
  assert not p.is_visible('#quickA')
  gate=p.input_value('#timeNumber')
  click('#timeNext');assert p.is_visible('#returnGate')
  click('#returnGate');assert p.input_value('#timeNumber')==gate
  click('[data-layer=local]');assert not p.is_visible('#sampleResults')
  click('[data-layer=source]');click('#sampleDetail')
  assert '超时差' in p.inner_text('#compareRows');click('#showDelta')
  click('#next10');assert number()==15
  first=attr('#space','data-observed');assert first
  click('#showDelta');click('#chooseRef');wait("document.querySelector('#compareName').textContent.includes('demo-local')")
  assert '恢复' in p.inner_text('#chooseRef')
  with p.expect_download() as dl:click('#deltaCSV')
  csv=dl.value.path().read_text()
  assert 'source_minus_reference' in csv and 'E4,kW/sr' in csv and csv.count('\n')>4300
  click('#chooseRef');p.select_option('#refChoice','example')
  click('#deviation .barPin');click('#future');wait("document.querySelector('#compareStamp').textContent.includes('#16')")
  assert 'demo-local' in p.inner_text('#compareName')
  snap('v8-delta')
  p.select_option('#refChoice','gateway');wait("document.querySelector('#compareName').textContent.includes('demo-local')")
  click('#past');wait("document.querySelector('#compareName').textContent.includes('demo-local') && document.querySelector('#compareStamp').textContent.startsWith('#15')")
  def broken(route):
   route.fulfill(json={'format':'euv-model/1','requestId':'stale','provider':'late','outputs':{'ifW':123456}})
  p.route('**/v1/model',broken);click('#future')
  wait("document.querySelector('#compareStatus').textContent.includes('失败')")
  assert '123456' not in p.inner_text('#compareRows') and p.is_disabled('#deltaCSV')
  p.unroute('**/v1/model',broken);click('#chooseRef')
  wait("document.querySelector('#compareName').textContent.includes('demo-local')")
  p.select_option('#refChoice','example');click('#showDelta')
  sets={s:set() for s in ['#timeImages canvas','#pcams canvas','#epdscope','#space']}
  for mode in ['local','blend','diff','source']:
   click('[data-layer='+mode+']');p.wait_for_timeout(170)
   for key in sets:sets[key].add(signature(key))
  assert all(len(v)==4 for v in sets.values()),[len(v) for v in sets.values()]
  click('[data-mark=pp]');assert not attr('#space','data-observed')
  assert attr('#pcams canvas','data-display')=='local'
  panel();click('#frameGate');close();assert attr('#space','data-observed')
  click('[data-layer=blend]');click('#layoutToggle');click('#triad')
  p.wait_for_selector('.viewWin')
  wait("[...document.querySelectorAll('.viewWin canvas')].filter(e=>e.dataset.observed===document.querySelector('#space').dataset.observed).length===3")
  snap('v8-multi')
  click('#layoutToggle');click('#clearWindows')
  for kind in ['SCAM','PCAM','EPD']:
   click('.miniPop[data-w-open='+kind+']')
   key='[data-window='+kind+'] canvas[data-display]'
   p.wait_for_selector(key)
   assert attr(key,'data-display')=='blend'
   old=signature(key);click('#future');p.wait_for_timeout(200)
   assert old!=signature(key),kind
   click('[data-layer=diff]');assert attr(key,'data-display')=='diff'
   snap('v8-'+kind);click('#layoutToggle');click('#clearWindows');click('[data-layer=blend]')
  check()
  print('PASS · fixed geometry, UTC filters, restoration, independent 3D and sensor layers, two model references, CSV')
  # Two synthetic source shots 20 µs apart. Deliver the second camera packet
  # late and prove it cannot inherit the first shot or move a paused master.
  close()
  run=json.loads(Path('fixtures/shots.json').read_text())
  frames=run.pop('frames')[:10]
  run.update(id='test-phase-stream',source='device',clock='TEST-ONLY')
  origin=int(frames[0]['shot']['ppTimeNs'])
  for i,f in enumerate(frames):
   phase=i//5
   if phase:f['shot']['eventsNs']['mp']+=2
   f['shot']['ppTimeNs']=str(origin+phase*20000)
   if phase and f['ppNs']>=2000:f['ppNs']+=2
   stamp=origin+phase*20000+f['ppNs']
   for m in f['measurements']:m['timeNs']=str(stamp+int(m['timeNs'])-int(f['timeNs']))
   f['timeNs']=str(stamp)
  packages=[frames[:5],frames[5:8]+frames[9:],[frames[8]]]
  sent,available=0,1
  def stream(route):
   global sent
   payload=packages[sent] if sent<available else []
   if payload:sent+=1
   route.fulfill(json={'cursor':sent,'run':{**run,'frames':payload}})
  p.route('**/v1/stream?*',stream)
  click('#gateOpen');click('#gatePreset');p.keyboard.press('Escape')
  click('[data-source=live]');close();click('#sourceSetup')
  p.select_option('#adapter','gateway');click('#useSource')
  wait("document.querySelector('#stamp').dataset.ns==='"+frames[4]['timeNs']+"'")
  click('[data-layer=source]')
  wait("document.querySelector('#pcams canvas').dataset.time==='2021'")
  available=2
  wait("document.querySelector('#stamp').dataset.ns==='"+frames[9]['timeNs']+"'")
  assert p.locator('#pcams canvas[data-missing="同发缺测"]').count()==2
  assert attr('#timeImages canvas','data-time')=='2002'
  assert attr('#epdscope','data-time')=='2023'
  click('#recordPlay');available=3
  wait("document.querySelectorAll('#pcams canvas[data-missing]').length===0")
  assert attr('#pcams canvas','data-time')=='2023' and attr('#pcams canvas','data-shot')=='810001'
  assert attr('#stamp','data-ns')==frames[9]['timeNs'] and attr('#timeDeck','data-ns')=='2032'
  assert not errors,errors
  print('PASS synthetic 20 µs spacing, MP moved by +2 ns, late same-shot gate and pause')
  b.close()
finally:proc.terminate();proc.wait(timeout=4)
