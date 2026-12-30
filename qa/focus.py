"""Exercise the exact single HTML in a fresh, network-off Chromium context."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os, json, csv, io
Path('scratch').mkdir(exist_ok=True)
doc=Path('preview/EUV-Lab-FocusUp.html').read_text()
assert '<body data-open-focus>' in doc
assert '<script src=' not in doc and 'rel="stylesheet"' not in doc
with sync_playwright() as pm:
 for compat in [False,True]:
  args=['--disable-webgl'] if compat else ['--enable-unsafe-swiftshader','--use-angle=swiftshader']
  b=pm.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=args)
  ctx=b.new_context(viewport={'width':1440,'height':900},accept_downloads=True,offline=True)
  page=ctx.new_page()
  errs=[];network=[]
  page.on('pageerror',lambda e:(errs.append(str(e)),print(e,flush=True)))
  page.on('request',lambda r:network.append(r.url) if r.url.startswith(('http:','https:')) else None)
  page.on('console',lambda x:errs.append(x.text[:160]) if x.type=='error' else None)
  page.set_default_timeout(18000)
  page.set_content(doc)
  page.wait_for_selector('#load',state='hidden')
  page.wait_for_selector('#fuControls')
  assert page.locator('#space').get_attribute('data-renderer')==('canvas2d' if compat else 'webgl2')
  def click(s,i=0):page.locator(s).nth(i).click()
  def see(n):
   page.wait_for_timeout(230)
   page.screenshot(path='scratch/'+n+'.png',full_page=True)
   assert page.evaluate('document.body.scrollWidth<=innerWidth')
   assert not errs,errs
   print(n,page.inner_text('#fuState'),page.locator('#space').bounding_box(),flush=True)
  def num(s,v):
   page.fill(s,str(v));page.press(s,'Enter')
  def power():
   return float(page.inner_text('[data-metric=ifW] .value').split()[0])
  def sample(n):
   click('[data-stepz="'+str(n)+'"]')
   assert ['腰前','束腰','腰后'][n+1] in page.inner_text('#fuState')
  assert '会聚' in page.inner_text('#fuState')
  assert power()==83.46
  assert '1.889 mm' in page.inner_text('#fuLegend')
  see('fu-soft' if compat else 'fu')
  if compat:
   sample(1);assert power()==88.75
   click('[data-beam=pp]');click('#fuViews button',1);see('fu-compat-detail')
   click('#home');see('software-system')
   assert not errs and not network,(errs,network)
   ctx.close();b.close()
   continue
  click('#export')
  with page.expect_download() as off:click('.option',6)
  assert off.value.path().read_bytes()==doc.encode()
  click('#fuViews button',2);see('face')
  assert '+7.56 µm' in page.inner_text('#fuFaceKey')
  click('#zero');assert float(page.input_value('#n-x'))==0
  num('#n-x',30)
  sample(0);assert power()==170.54
  sample(1);assert power()==88.75 and '−7.56 µm' in page.inner_text('#fuFaceKey')
  click('#align');assert '0.00' in page.inner_text('[data-metric=offset]')
  num('#n-x',30);sample(-1)
  click('#pupilZero');assert page.input_value('#n-mpHX')=='0'
  click('#pupilTest');assert page.input_value('#n-mpHX')=='1'
  num('#n-mpHX',2)
  assert power()==83.46
  click('#fuCite')
  assert page.locator('.fuResearch tbody tr').count()==3
  assert page.locator('#content a').count()==14
  assert 'US20120019826A1' in page.inner_text('#content')
  see('fu-evidence');click('#close')
  click('#fuPanelNav button',2);click('#openAll')
  with page.expect_download() as saved:click('#saveFocus')
  rows=list(csv.DictReader(io.StringIO(saved.value.path().read_text(encoding='utf-8-sig'))))
  assert len(rows)==81 and len(rows[0])==30
  assert abs(float(rows[20]['IF_W'])-83.4595)<.001 and abs(float(rows[60]['walk_y_um'])+7.558)<.001
  click('#close')
  click('#export')
  with page.expect_download() as file:click('.option',0)
  case=json.loads(file.value.path().read_text())
  assert case['version']=='5.2.0' and len(case['output'])==220
  click('#fuPanelNav button',0)
  click('[data-beam=pp]');click('#fuViews button',1);see('ppdetail')
  sample(-1);assert power()==49.98
  sample(1);assert power()==65.02
  sample(0);assert power()==83.46
  click('[data-beam=rp]');click('#fuViews button',0);sample(1);assert power()==88.44
  click('#fuPanelNav button',2);see('fu-rp')
  click('[data-edit=timing]');num('#n-rpLead',0);assert page.is_disabled('#fuZ') and '未触发' in page.inner_text('#summary')
  num('#n-rpLead',160);click('[data-edit=optics]');num('#fuZ',-2)
  assert page.input_value('#fuZ')=='-2'
  click('#resolvedToggle');assert '分时' in page.inner_text('#readout')
  click('#reset');assert power()==206.27
  click('#home');assert page.is_hidden('#fuScene')
  page.set_input_files('#file',str(file.value.path()))
  page.wait_for_selector('#fuControls')
  assert power()==83.46
  click('#fuPanelNav button',1);assert '预光' in page.inner_text('#summary')
  click('#enterNs');assert page.is_visible('#nsPanels') and page.is_hidden('#fuScene')
  click('#enterFu');assert page.is_hidden('#nsPanels') and page.is_visible('#fuScene') and page.is_visible('#timeDeck')
  click('#fuViews button',0)
  click('#resolvedToggle');assert power()==83.46
  click('#fuPanelNav button',0)
  for w in (1280,920,821,390,360):
   page.set_viewport_size({'width':w,'height':720 if w>820 else 860})
   if w<821:click('#mobile button',1)
   see('fu'+str(w))
  assert not errs and not network,(errs,network)
  ctx.close();b.close()
 print('Standalone OK · WebGL2 + Canvas · 0 network requests')
