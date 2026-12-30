"""Verify local configuration editing, state ownership and gateway publication."""
import json,os,secrets,socket,subprocess,time,urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
os.chdir(Path(__file__).resolve().parents[1])
Path('scratch').mkdir(exist_ok=True)
with socket.socket() as sock:
 sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
root='http://127.0.0.1:'+str(port)
token=secrets.token_urlsafe(28)
def request(path,body=None,method='GET'):
 req=urllib.request.Request(root+'/v1/config'+path,method=method,headers={'Content-Type':'application/json','Authorization':'Bearer '+token},data=None if body is None else json.dumps(body).encode())
 with urllib.request.urlopen(req,timeout=5) as r:return json.load(r)
service=subprocess.Popen(['node','connect/gateway.mjs'],env={**os.environ,'CONFIG_TOKEN':token,'PORT':str(port),'LAB_DB':':memory:','LIVE_RUN':''})
try:
 for i in range(100):
  try:request('');break
  except OSError:time.sleep(.05)
 with sync_playwright() as pm:
  browser=pm.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--disable-webgl'])
  p=browser.new_page(viewport={'width':1366,'height':768},reduced_motion='reduce',accept_downloads=True)
  errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.set_default_timeout(16000)
  click=p.click;wait=p.wait_for_function
  p.goto(root);wait('!!window.EUVConfig')
  def sample():return p.evaluate('window.EUVConfig.state()')
  def download(btn):
   with p.expect_download() as d:click(btn)
   return json.loads(d.value.path().read_text())
  def shot(name):
   p.mouse.move(0,0);p.locator('#configPanel').screenshot(path='scratch/control-'+name+'.png')
  def box(selector):return p.locator(selector).bounding_box()
  def edit(key,value):p.fill('[data-field="'+key+'"]',str(value))
  def query(term):p.fill('#cfgQuery',term)
  def openpanel():click('#configOpen');p.wait_for_selector('#configPanel')
  def submit():click('#cfgPreview');click('#cfgApply');p.wait_for_selector('#configPanel',state='hidden')
  def discard():
   p.once('dialog',lambda d:d.accept())
   click('#cfgClose')
  assert p.inner_text('#configOpen').strip()==''
  before=sample();openpanel()
  for w,h in [(1152,720),(1280,720),(1440,900),(1920,1080),(1366,768)]:
   p.set_viewport_size({'width':w,'height':h})
   assert p.evaluate("""()=>['#configPanel','#cfgList','.cfgTop','.cfgTools','.cfgFoot','#cfgTree'].every(q=>{let e=document.querySelector(q);return e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().bottom<=innerHeight})"""),w
  p.fill('#cfgName','光路校准 A');click('#cfgStar');edit('schupp.S1.theta',86)
  shot('panel');pos=box('#cfgPreview')
  query('inputs.seed');edit('inputs.seed',999);click('#cfgPreview')
  assert p.is_visible('#cfgMessage.wrong') and sample()['model']==before['model']
  edit('inputs.seed',67);query('PCAM');click('#cfgSelected')
  assert p.locator('#cfgList tbody tr').count()==2 and box('#cfgPreview')==pos
  click('#cfgPreview');shot('review')
  assert '86' in p.inner_text('#cfgList') and sample()['calibration']['schupp.S1.theta']==90
  click('#cfgBack');assert p.input_value('[data-field="inputs.seed"]')=='67'
  cfg=download('#cfgExport');assert cfg['values']=={'schupp.S1.theta':86,'inputs.seed':67}
  submit();s=sample();assert s['model']['inputs']['seed']==67 and s['calibration']['schupp.S1.theta']==86
  assert s['model']['output']['ifW']!=before['model']['output']['ifW']
  p.reload();wait('!!window.EUVConfig');assert sample()['model']['inputs']['seed']==67
  openpanel();click('[data-scope=static]');static=download('#cfgExport')['values']
  assert len(static)>200 and all(not k.startswith(('inputs.','source.','output.')) for k in static)
  click('[data-scope=all]');allcfg=download('#cfgExport')
  assert len(allcfg['values'])==len(static)+len(s['model']['inputs'])+len(s['model']['output'])
  click('#cfgClear');query('noSuchTerm');assert '无匹配' in p.inner_text('#cfgList')
  query('seed');edit('inputs.seed',74);submit()
  openpanel();click('#cfgLibrary');p.get_by_role('button',name='我的收藏',exact=True).click();shot('library')
  assert p.locator('.cfgRecord').count()==1
  click('.cfgRecord button:last-child');click('#cfgClear')
  query('schupp.S1.theta');click('#cfgList tbody input[type=checkbox]');submit()
  assert sample()['model']['inputs']['seed']==74
  print('PASS selection, filter, draft errors, diff, favorite, scoped restore, download, reload')
  openpanel();p.set_input_files('#cfgFile',dict(name='test.json',mimeType='application/json',buffer=b'{"format":"bad"}'))
  p.wait_for_selector('#cfgMessage.wrong');assert sample()['model']['inputs']['seed']==74
  p.set_input_files('#cfgFile',dict(name='test.json',mimeType='application/json',buffer=json.dumps(cfg).encode()))
  p.wait_for_function("document.querySelector('#cfgName').value==='光路校准 A'");submit()
  assert sample()['model']['inputs']['seed']==67
  openpanel();p.keyboard.press('Escape')
  assert p.evaluate("document.activeElement.id==='configOpen'")
  old=sample()
  v=request('',{'name':'镜头变更','values':{'ffa.focal':585,'gate.S.ref':3},'baseVersion':0},'PATCH')
  assert v['activeVersion']==0
  p.wait_for_timeout(2200);assert sample()['calibration']['ffa.focal']==500
  request('/refresh',{'version':1},'POST')
  wait("EUVConfig.state().calibration['ffa.focal']===585")
  assert sample()['model']['inputs']==old['model']['inputs']
  assert sample()['model']['output']['waist']!=old['model']['output']['waist']
  assert p.input_value('#gateRefS')=='mp'
  openpanel();edit('schupp.S1.theta',67)
  request('',{'name':'冲突复验','values':{'schupp.S1.theta':84},'baseVersion':1,'refresh':True},'PATCH')
  wait("document.querySelector('#cfgMessage').textContent.includes('网关')")
  assert p.input_value('[data-field="schupp.S1.theta"]')=='67'
  click('#cfgPreview');click('#cfgApply');assert p.is_visible('#configPanel')
  discard();wait("EUVConfig.state().calibration['schupp.S1.theta']===84")
  print('PASS JSON import, focus, remote save/refresh and pending edit conflict')
  click('[data-source=live]');wait("EUVConfig.state().frame?.seq>=0")
  openpanel();query('inputs.seed');assert not p.locator('[data-field="inputs.seed"]').count()
  query('source.ifW');assert '源端 · 只读' in p.inner_text('#cfgList')
  query('output.ifW');assert '计算值 · 只读' in p.inner_text('#cfgList')
  click('[data-scope=all]');frozen=download('#cfgExport');assert 'source.ifW' in frozen['values']
  state=download('#cfgLive')
  assert state['mode']=='live' and isinstance(state['utcNs'],str) and state['frame']['measurements']
  assert state['model']['inputs']==state['frame']['inputs']
  discard();click('[data-source=sim]');click('[data-source=replay]')
  p.set_input_files('#runFile','fixtures/shots.json');wait("EUVConfig.state().mode==='replay'&&EUVConfig.state().frame")
  f=sample()['frame'];openpanel();edit('schupp.S1.theta',82);submit()
  assert sample()['frame']==f
  print('PASS read-only acquisition and replay, real-time state export')
  assert not errors,errors
  browser.close()
finally:
 service.terminate();service.wait(timeout=5)
