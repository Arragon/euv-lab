"""Offline pulse sharing, delay, SCAM and chamber conventions."""
import os, json, math
from pathlib import Path
from playwright.sync_api import sync_playwright
Path('scratch').mkdir(exist_ok=True)
with sync_playwright() as pm:
 b=pm.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--disable-webgl'])
 page=b.new_page(offline=True,viewport={'width':1440,'height':905})
 errs=[]
 page.on('pageerror',lambda e:(errs.append(str(e)),print('ERR',e,flush=True)))
 page.on('request',lambda r:errs.append(r.url) if r.url.startswith('http') else None)
 page.set_default_timeout(5500)
 page.set_content(Path('preview/EUV-Lab-FocusUp.html').read_text())
 page.wait_for_selector('#load',state='hidden')
 click=page.click
 text=page.inner_text
 def see(n):
  page.wait_for_timeout(80)
  page.screenshot(path='scratch/link'+n+'.png')
  print(n,text('#flightRead'),text('#scamOpen'),page.evaluate('document.body.scrollWidth-innerWidth'),flush=True)
  assert page.evaluate('document.body.scrollWidth<=innerWidth+1')
  assert not errs,errs
 def field(s,v):
  page.fill(s,str(v));page.press(s,'Enter')
 def beam(q):click('[data-beam='+q+']')
 def value(s):return float(page.input_value(s))
 assert page.input_value('#linkMode')=='2'
 assert page.locator('#summary .ds-camera').count()==2
 see('main')
 click('#scamOpen');see('dual')
 assert page.locator('#clockView .ds-camera').count()==2
 page.select_option('#clockFollow','0');click('#close')
 beam('rp');see('rp');field('#n-x',60);field('#n-y',45)
 beam('mp');assert value('#n-x')==60 and value('#n-y')==45
 click('#zero');beam('rp');assert value('#n-x')==value('#n-y')==0
 click('[data-edit=timing]');page.select_option('#linkMode','0');field('#n-rpX',15);beam('mp');assert value('#n-x')==0
 page.select_option('#linkMode','1');beam('rp');field('#n-y',30);beam('mp');assert value('#n-y')==30
 page.select_option('#linkMode','2')
 click('[data-edit=optics]');click('#zero');click('#pupilZero');beam('pp');click('#zero');click('#pupilZero')
 field('#shotNumber',2.4);assert '140.0' in text('#flightRead'),text('#flightRead')
 click('[data-edit=timing]');page.select_option('#flightMode','1');assert '168.0' in text('#flightRead')
 field('#n-ppY',-20);assert '188.0' in text('#flightRead')
 click('#layoutToggle');click('#metrology');click('[data-time=mp]');see('meter')
 assert page.locator('#mtDual .ds-camera').count()==2
 click('#close')
 click('#export')
 with page.expect_download() as d:page.locator('.option').nth(0).click()
 q=json.loads(d.value.path().read_text())
 print(q['version'],q['inputs']['ppX'],q['output']['deltaX'],flush=True)
 assert q['inputs']['ppX']==-20 and q['output']['deltaX']==188
 click('#reset');page.set_input_files('#file',str(d.value.path()))
 assert page.input_value('#flightMode')=='1'
 for w in [1280,990,821,390,320]:
  page.set_viewport_size({'width':w,'height':720 if w>820 else 860})
  see(str(w))
  click('#scamOpen')
  assert page.locator('dialog').evaluate('d=> d.scrollWidth<=d.clientWidth+1')
  click('#close')
 assert not errs,errs
 b.close()
