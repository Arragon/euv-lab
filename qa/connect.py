"""Desktop flow against the offline release and a temporary loopback-only gateway."""
import json,os,socket,subprocess,time,urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
os.chdir(root)
Path('scratch').mkdir(exist_ok=True)
with socket.socket() as s:
 s.bind(('127.0.0.1',0))
 port=s.getsockname()[1]
url='http://127.0.0.1:'+str(port)
server=subprocess.Popen(['node','connect/gateway.mjs'],env={**os.environ,'PORT':str(port),'LAB_DB':':memory:','LIVE_RUN':'','MODEL_MODULE':''})
try:
 for n in range(50):
  try:
   with urllib.request.urlopen(url+'/v1/history') as r:assert r.status==200
   break
  except OSError:time.sleep(.1)
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--disable-webgl'])
  p=b.new_page(viewport={'width':1440,'height':900},accept_downloads=True)
  errors=[]
  p.on('pageerror',lambda err:errors.append(str(err)))
  p.set_default_timeout(8000)
  def expand():
   if not p.is_visible('#dataBar'):p.click('#clockOpen')
  def click(selector):
   if selector in ('#finishRecord','#catchUp','#rxToggle','#liveStop','#recordSave','#fork','#stamp','#frameGate','#retryModel'):expand()
   p.click(selector)
  wait=p.wait_for_function
  text=p.inner_text
  def snap(k):
   p.wait_for_timeout(130)
   p.screenshot(path='scratch/connect-'+k+'.png')
   assert not errors,errors
  def tab(k):click('[data-source="'+k+'"]')
  def num(k,v):
   p.fill('#n-'+k,str(v));p.press('#n-'+k,'Enter')
  def layout():
   expand()
   p.wait_for_timeout(100)
   dims=p.evaluate("""()=>[document.body.scrollWidth-innerWidth, ...['header','#dataBar','#sourceValues','#cursorStrip','#settings','#point','#metrics'].map(s=>{const e=document.querySelector(s);return e.scrollWidth-e.clientWidth})]""")
   assert max(dims)<3,dims
   assert p.locator('#recordRail').bounding_box()['width']>230
   assert p.locator('#space').bounding_box()['height']>220
   assert p.locator('#metrics').bounding_box()['y']+p.locator('#metrics').bounding_box()['height']<=p.viewport_size['height']+2
  def start():p.wait_for_selector('#editTabs')
  p.goto(url);start()
  snap('optics')
  click('#analysisToggle');p.keyboard.press('ArrowDown');p.keyboard.press('Escape')
  assert p.evaluate("document.activeElement.id")=='analysisToggle'
  click('[data-edit=timing]');num('delay',2.4);assert p.input_value('#n-delay')=='2.4'
  snap('timing')
  click('[data-edit=optics]');num('x',62)
  click('#sourceSetup');p.check('#recordToggle');click('#useSource')
  num('x',26);num('x',89);click('#finishRecord')
  tab('replay');wait("document.querySelector('#recordRail').max>=2")
  assert p.input_value('#n-x')=='62'
  click('#future');assert p.input_value('#n-x')=='26'
  click('#future');assert p.input_value('#n-x')=='89'
  tab('sim');assert p.input_value('#n-x')=='89'
  tab('live');wait("Number(document.querySelector('#recordRail').max)>=3")
  assert p.evaluate("document.querySelector('#axes').inert")
  assert not p.is_visible('#ioMessage'),text('#ioMessage')
  click('#past')
  clock=p.get_attribute('#stamp','data-ns')
  old=int(p.get_attribute('#recordRail','max'))
  p.wait_for_timeout(1200)
  assert int(p.get_attribute('#recordRail','max'))>old and p.get_attribute('#stamp','data-ns')==clock
  click('#catchUp');assert clock!=p.get_attribute('#stamp','data-ns')
  click('#rxToggle');snap('live')
  assert p.locator('#sourcePane canvas:visible').count()>=7
  for w,h in [(1440,900),(1280,720),(1366,768),(1920,1080)]:
   p.set_viewport_size({'width':w,'height':h})
   snap('live-'+str(w));layout()
  p.set_viewport_size({'width':1440,'height':900})
  click('#liveStop')
  with p.expect_download() as export:click('#recordSave')
  payload=json.loads(export.value.path().read_text())
  assert payload['source']=='demo'
  copy=p.input_value('#n-x');click('#fork');assert p.input_value('#n-x')==copy
  num('x',32)
  tab('replay');p.set_input_files('#runFile','fixtures/lab-run.json')
  wait("document.querySelector('#stamp').dataset.ns==='1767225600123456789'")
  expand();rail=p.locator('#recordRail').bounding_box()
  y=rail['y']+rail['height']/2
  p.mouse.move(rail['x']+8,y);p.mouse.down()
  p.mouse.move(rail['x']+rail['width']*.65,y,steps=4);p.mouse.up()
  assert 5<=int(p.input_value('#recordRail'))<=9
  expand();p.fill('#recordRail','1')
  assert p.get_attribute('#stamp','data-ns')=='1767225600623456789'
  click('#stamp');p.fill('#seekNs','1767225602623456789');click('#seekForm button')
  assert p.input_value('#recordRail')=='5'
  click('[data-mark=pp]');assert '回到采样时刻' in text('#frameGate')
  click('#frameGate');assert 'PP' in text('#frameGate') and float(p.input_value('#timeNumber'))>2000
  click('#rxToggle');assert text('[data-channel=P1] span')=='超时差'
  assert p.is_hidden('[data-channel=P1] canvas')
  snap('replay')
  if p.is_visible('#dataBar'):click('#clockOpen')
  click('#layoutToggle');click('#triad')
  p.wait_for_selector('.viewWin')
  assert p.locator('.viewWin:visible').count()==3
  assert p.locator('#sourcePane').bounding_box()['height']>=150
  assert p.evaluate("document.querySelector('#sourcePane').scrollHeight<=document.querySelector('#sourcePane').clientHeight+1")
  expand();p.fill('#recordRail','7')
  assert p.input_value('#n-x')=='63' and p.get_attribute('#stamp','data-ns')=='1767225603623456789'
  snap('three')
  expand();p.fill('#recordRail','5')
  if p.is_visible('#dataBar'):click('#clockOpen')
  click('#layoutToggle');click('#clearWindows')
  p.set_input_files('#runFile',{'name':'broken.json','mimeType':'application/json','buffer':b'{"version":"bad"}'})
  wait("!document.querySelector('#ioMessage').hidden")
  assert p.input_value('#recordRail')=='5'
  click('#future');click('#future')
  assert text('[data-channel=E3] span')=='质量异常'
  expand();p.select_option('#recordRate',label='5×');click('#recordPlay');wait("document.querySelector('#recordRail').value==='11'")
  tab('sim');assert p.input_value('#n-x')=='32'
  p.reload();start();tab('replay')
  wait("document.querySelector('#historyList').options.length>=3")
  expand();p.select_option('#historyList','fixture-84-12');wait("document.querySelector('#recordRail').max==='11'")
  click('#future');assert p.get_attribute('#stamp','data-ns')=='1767225600623456789'
  p.set_input_files('#runFile','examples/baseline.json')
  wait("document.querySelector('#recordRail').max==='0'")
  assert '旧工况' in text('#ioMessage')
  tab('live');click('#sourceSetup');p.select_option('#adapter','gateway');click('#useSource')
  wait("document.querySelector('#stamp').title.includes('gateway')")
  wait("Number(document.querySelector('#recordRail').max)>=2")
  click('#liveStop');tab('replay');click('#sourceSetup');click('#serverList')
  p.wait_for_selector('#remoteList');click('#useSource')
  wait("!document.querySelector('dialog').open")
  assert 'gateway' in p.get_attribute('#stamp','title')
  tab('sim');click('#sourceSetup');p.select_option('#adapter','gateway');p.check('#recordToggle');snap('setup');click('#useSource')
  wait("document.querySelector('#origin').textContent.includes('demo-local')")
  num('x',102);wait("document.querySelector('#origin').textContent.includes('demo-local')")
  assert text('#rxIf') not in text('#results') and p.get_attribute('#space','data-observed')
  snap('model')
  def late(route):
   q=route.request.post_data_json
   route.fulfill(json={'format':'euv-model/1','requestId':'wrong','provider':'wrong','outputs':{'ifW':999}})
  p.route('**/v1/model',late);num('x',75)
  wait("document.querySelector('#connState').textContent.includes('失败')")
  assert text('#rxIf')=='—' and '匹配' in text('#ioMessage')
  p.unroute('**/v1/model',late);click('#retryModel')
  wait("document.querySelector('#origin').textContent.includes('demo-local')")
  tab('live');tab('sim');tab('replay')
  wait("document.querySelector('#historyList').options.length>=4")
  p.wait_for_timeout(600)
  assert p.get_attribute('[data-source=replay]','aria-pressed')=='true'
  assert not errors,errors
  offline=b.new_page(offline=True)
  offline.on('pageerror',lambda e:errors.append(str(e)))
  offline.on('request',lambda r:errors.append(r.url) if r.url.startswith('http') else None)
  offline.set_content((root/'preview/EUV-Lab-Metrology.html').read_text())
  offline.click('[data-source=live]');offline.wait_for_selector('[data-kind=ok]',state='attached')
  offline.click('[data-source=replay]');offline.set_input_files('#runFile','fixtures/lab-run.json')
  offline.wait_for_function("document.querySelector('#recordRail').max==='11'")
  assert not errors,errors
  b.close();print('PASS · recording + live review + aligned signals + persistence + import + model + offline')
finally:
 server.terminate();server.wait(timeout=5)
