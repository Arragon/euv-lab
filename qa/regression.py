"""Regression mode with offline gates and a local in-memory model provider."""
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
  import sys,csv
  gl='webgl2' in sys.argv
  b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'] if gl else ['--disable-webgl'])
  p=b.new_page(viewport=dict(width=1440,height=900),accept_downloads=True)
  p.set_default_timeout(18500)
  errors=[]
  p.on('pageerror',lambda err: errors.append(str(err.stack)))
  p.on('request',lambda r:errors.append(r.url) if r.url.startswith('http') and not r.url.startswith(url) else None)
  click,wait,text,attr=p.click,p.wait_for_function,p.inner_text,p.get_attribute
  def ready():
   wait("document.querySelectorAll('#regRows tr').length>3")
   assert not errors,errors
  def done():
   wait("document.querySelector('#regBatch').textContent==='重新计算'")
   ready()
  def snap(name):
   p.screenshot(path='scratch/reg-'+name+'.png')
   assert not errors,errors
  def menu():
   if not p.is_visible('#regMenu'):click('#regOpen')
  def cmd(k):
   click('#regCompare');click('#regViews [data-reg='+k+']')
  def closing(k):click('[data-window='+k+'] [data-action=close]')
  def position(k,where):
   key='[data-window='+k+']'
   click(key+' [data-action=place]');click(key+' [data-where='+where+']')
   assert attr(key,'data-place')==where
  def gate(seq):
   menu();click('#regGates [data-seq="'+str(seq)+'"]')
   p.keyboard.press('Escape');ready()
  def check():
   out=p.evaluate("""()=>Array.from(document.querySelectorAll('header,#switches,#meterTitle,#timePanel .metersLabel,#timePanel .timeHeader,.analysisWin .regHead,.analysisWin .regFoot,.analysisWin .winBar,#regMenu,#regSceneMenu')).filter(e=>e.offsetWidth).map(e=>[e.id||e.parentNode.id,e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight])""")
   assert all(w<=2 and h<=2 for k,w,h in out),out
   assert p.is_visible('#timeDeck') and p.is_visible('#pad') and not p.locator('main').evaluate('e=>e.inert')
  def load(file,n):
   p.set_input_files('#runFile','fixtures/'+file+'.json')
   wait("document.querySelector('#recordRail').max==='"+str(n-1)+"'")
   done()
  p.goto(url+'/#regression')
  p.wait_for_selector('#regGates [data-seq]',state='attached')
  done();check()
  assert text('#regProgress')=='24 / 24 帧'
  assert '6 个样本' in text('#regRange')
  assert 'PCAM' in text('#regTag')
  wait("document.querySelector('#space').dataset.reconstruction==='PCAM'")
  assert 'A − B' in text('#results')
  first=p.text_content('#regRows')
  tick=p.locator('#timeDeck').bounding_box()
  click('#pcams [data-reg=DP]')
  assert p.is_visible('#regDP') and p.locator('#timeDeck').bounding_box()==tick
  p.select_option('#regDP [data-layer]','diff')
  position('DP','right')
  p.wait_for_timeout(450);check();snap('pcam')
  click('#gateOpen');click('#gatePreset');p.keyboard.press('Escape')
  gate(2)
  wait("document.querySelector('#regDP .regFoot').textContent.includes('RMSE')")
  assert attr('[data-window=DP]','data-time')=='2021'
  assert 'SCAM' in text('#regTag')
  assert p.input_value('#recordRail')=='2'
  click('#gateOpen');click('#gateReset');p.keyboard.press('Escape')
  gate(3)
  click('#timeNext')
  wait("document.querySelector('#space').dataset.reconstruction===''")
  assert '无采样' in text('#regDP .regFoot')
  click('#regDP .regFoot button');ready()
  wait("document.querySelector('#space').dataset.reconstruction==='PCAM'")
  gate(2)
  assert 'SCAM' in text('#regTag') and p.input_value('#recordRail')=='2'
  click('#future');ready();assert p.input_value('#recordRail')=='6'
  click('#past');ready();assert p.input_value('#recordRail')=='2'
  click('#timePanel [data-reg=DS]')
  for i in range(6):
   p.hover('#regDS [data-img="'+str(i)+'"]')
   assert 'px' in text('#regDS .regFoot')
  assert p.input_value('#regDP [data-layer]')=='diff'
  head='[data-window=DS] .winMove'
  point=p.locator(head).bounding_box()
  x,y=point['x']+42,point['y']+15
  p.mouse.move(x,y);p.mouse.down();p.mouse.move(x+25,y+16,steps=6);p.mouse.up()
  assert p.locator(head).bounding_box()['x']>point['x']+20
  box=p.locator(head).bounding_box()
  p.focus(head);p.keyboard.press('ArrowRight');p.keyboard.press('Shift+ArrowRight')
  larger=p.locator(head).bounding_box()
  assert larger['x']>box['x'] and larger['width']>box['width']
  click('#regScene');click('#regMix [data-k=joint]');p.keyboard.press('Escape')
  click('#layoutToggle');p.fill('#layoutName','双窗回归');click('#saveLayout button')
  if p.is_visible('#layoutMenu'):click('#layoutToggle')
  closing('DS');closing('DP')
  click('#regScene');click('#regMix [data-k=b]');p.keyboard.press('Escape')
  click('#layoutToggle');click('.wmRecall')
  assert attr('#regScene','data-layer')=='joint'
  click('#regScene');click('#regMix [data-k=native]');p.keyboard.press('Escape')
  assert p.input_value('#regDP [data-layer]')=='diff'
  assert attr('[data-window=DP]','data-place')=='right'
  assert p.locator(head).bounding_box()==larger
  closing('DP');closing('DS')
  click('#regScene');click('#regSceneMenu [data-reg=SHAPE]')
  click('#reg3D [data-axis=Y]')
  old=attr('#regVolume','data-pose')
  p.hover('#regVolume');p.mouse.down();p.mouse.move(160,237,steps=5);p.mouse.up()
  assert attr('#regVolume','data-pose')!=old
  click('#reg3D [data-axis="↺"]')
  for i in [2,3]:
   gate(i)
   outputs=set()
   for key in ['a','b','overlay','joint','diff']:
    click('#regLayer [data-k='+key+']')
    assert attr('#regVolume','data-style')==key
    outputs.add(p.locator('#regVolume').evaluate('el=>el.toDataURL()'))
   assert len(outputs)==5
  for w,h in [(1280,720),(1366,768),(1920,1080),(1440,900)]:
   p.set_viewport_size(dict(width=w,height=h));p.wait_for_timeout(200);check()
  closing('SHAPE')
  for k in ['SHAPE','DP','DS','TREND','DE','RESULT']:
   cmd(k)
   box='[data-window='+k+']'
   old=p.locator(box).bounding_box()['width']
   click(box+' [data-action=grow]')
   assert p.locator(box).bounding_box()['width']>old
   p.keyboard.press('Escape')
   assert p.locator(box).bounding_box()['width']==old
   closing(k)
  click('#metrics [data-reg=RESULT]')
  click('#regMore');assert '时差' in text('#regSetup');click('#regDismiss')
  assert p.text_content('#regRows')==first
  menu();click('#regPlan [data-k=fixed]');click('#regParams');click('#regTake')
  p.fill('[data-field=seed]','200');click('#regApply')
  assert p.is_visible('#regSetup') and text('#regProblem')
  p.fill('[data-field=seed]','70');click('#regApply')
  done();assert p.text_content('#regRows')!=first
  click('#regCompare')
  with p.expect_download() as file:click('#regCSV')
  rows=list(csv.DictReader(file.value.path().read_text(encoding='utf-8-sig').splitlines()))
  values=[row for row in rows if row['measurement']=='IF 功率']
  assert len(values)==24 and len(set(row['B'] for row in values))==1 and len(set(row['A'] for row in values))==6
  assert all(json.loads(row['B_inputs'])['seed']==70 for row in values)
  before=p.locator('#regRows tr:first-child td').all_text_contents()
  field=p.locator('#axes input[type=number]').first
  assert field.is_editable()
  field.fill('60');field.press('Enter');done()
  after=p.locator('#regRows tr:first-child td').all_text_contents()
  assert before[1]==after[1] and before[2]!=after[2],(before,after)
  print('PASS main controls, fixed A, dual image probes, layout, stereo and CSV',flush=True)
  menu();click('#regPlan [data-k=follow]');done();assert p.text_content('#regRows')==first
  field.fill('47');field.press('Enter');done()
  assert 'overridden' in field.get_attribute('class')
  click('#future');done()
  assert field.input_value()=='47'
  other=p.locator('#axes input[type=number]').nth(1)
  other.fill('11');other.press('Enter');done()
  menu();assert p.locator('#regOverrideRows button').count()==2
  p.locator('#regOverrideRows button').last.click();done()
  assert field.input_value()=='47' and other.input_value()!='11'
  menu();assert p.locator('#regOverrideRows button').count()==1
  click('#regOverrideRows button');done()
  assert field.input_value()!='47'
  click('#past');done();assert p.text_content('#regRows')==first
  print('PASS single-parameter override follows shot changes and restores recorded inputs',flush=True)
  closing('RESULT')
  click('#sections button:has-text("腔体内部")')
  click('#zoomChamber')
  gate(2)
  target='#targetWindow canvas'
  wait("document.querySelector('#targetWindow canvas').dataset.reconstruction==='SCAM'")
  assert attr(target,'data-markers')=='pp rp mp' and attr(target,'data-ghosts')=='3' and attr(target,'data-trail')=='true'
  snap('scam')
  click('#targetWindow [data-reg=scene]');click('#regMix [data-k=diff]');p.keyboard.press('Escape')
  gate(3)
  wait("document.querySelector('#targetWindow canvas').dataset.reconstruction==='PCAM'")
  assert attr(target,'data-markers')=='pp rp mp'
  click('#zoomChamber')
  cmd('TREND')
  click('#regWorst');ready()
  assert int(p.input_value('#recordRail'))>=20
  p.select_option('#regMetric','dice')
  assert '24 个样本' in text('#regRange')
  click('#liveEPD [data-reg=DE]');click('#regResidual');p.select_option('#regChannel','E2')
  click('#regWave',position={'x':160,'y':72})
  wait("document.querySelector('#regState').textContent.includes('无采样')")
  menu();click('#regExit');assert p.is_hidden('#regBoard') and p.is_visible('main')
  print('PASS chamber, shot markers, waveform and trends',flush=True)
  click('[data-source=live]');wait("document.querySelector('#stamp').dataset.ns")
  click('#regOpen')
  wait("Number(document.querySelector('#recordRail').max)>=2")
  click('#recordPlay');done()
  assert attr('#clockOpen','data-following')=='false'
  menu();p.select_option('#regEngine','gateway');click('#regGo');ready()
  assert p.input_value('#regEngine')=='gateway'
  cmd('TREND');click('#regBatch');done()
  assert '失败' not in text('#regProgress')
  print('PASS local gateway uses current frame and range, live pause and UTC',flush=True)
  load('midnight',24)
  click('#clockOpen');p.fill('#since','2026-01-01T23:59:58');p.fill('#until','2026-01-02T00:00:02');click('#timeFilter button');click('#clockOpen')
  wait("document.querySelector('#regProgress').textContent.includes('9 / 9')")
  click('#clockOpen');click('#allFrames');click('#clockOpen')
  load('lab-run',12)
  for _ in range(5):click('#future')
  ready()
  assert '超时差' in text('#regQuality'),text('#regQuality')
  assert '—' in text('#regFigures')
  load('shots',15)
  gate(1)
  assert p.input_value('#recordRail')=='1'
  menu();click('#regExit')
  assert p.is_visible('main') and p.input_value('#recordRail')=='1'
  click('[data-source=sim]')
  assert not errors,errors
  print('PASS recorded gates, quality, cross-date filter and workspace restoration',flush=True)
  b.close()
finally:
 proc.terminate()
 proc.wait()
