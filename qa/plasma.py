from playwright.sync_api import sync_playwright
from pathlib import Path
import os
Path('scratch').mkdir(exist_ok=True)
with sync_playwright() as pm:
 b=pm.chromium.launch(executable_path=os.getenv("CHROMIUM"),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 page=b.new_page(viewport={'width':1440,'height':900})
 errs=[]
 page.on('pageerror',lambda e: (errs.append(e),print(e,flush=True)))
 page.on('console',lambda x:errs.append(x.text[:160]) if x.type=='error' else None)
 page.set_default_timeout(7500)
 page.set_content(Path('preview/index.html').read_text())
 page.wait_for_selector('#load',state='hidden')
 def click(s,i=0):page.locator(s).nth(i).click()
 def see(n):
  page.wait_for_timeout(350)
  page.screenshot(path='scratch/'+n+'.png',full_page=True)
  assert page.evaluate('document.body.scrollWidth<=innerWidth')
  print(n,page.locator('#partName').inner_text(),page.locator('#space').bounding_box(),flush=True)
 def num(k,v):
  page.fill('#n-'+k,str(v));page.press('#n-'+k,'Enter')
 def outcome(s):assert s in page.locator('#results').inner_text(),page.locator('#results').inner_text()
 click('#scenarios');click('.option',17)
 page.evaluate("document.getElementById('toast').hidden=true")
 outcome('130.60')
 assert '76.08 W' in page.inner_text('#readout')
 see('plasma')
 assert round(float(page.input_value('#timeNumber'))-float(page.locator('[data-mark=peak] span').inner_text().split()[0]),2)==3.07
 initial=page.locator('#summary').inner_text()
 click('[data-mark=peak]');outcome('130.60')
 assert page.locator('#summary').inner_text()!=initial
 see('nsLaser')
 click('#nsPanels button',2)
 click('#openAll')
 see('nsReport')
 assert 'S42' in page.inner_text('#content')
 for j in [1,3,0]:
  click('[data-nsreport]',j)
 with page.expect_download() as dl:click('#saveTrace')
 data=dl.value.path().read_text(encoding='utf-8-sig')
 assert len(data.strip().splitlines())==385 and 'band_2pi_MW' in data
 click('#close')
 click('[data-mark=euv]')
 num('opacity',2);outcome('64.92')
 assert round(float(page.input_value('#timeNumber'))-float(page.locator('[data-mark=peak] span').inner_text().split()[0]),2)==1.85
 num('opacity',.5)
 click('#nsPanels button',3)
 click('[data-beam=pp]');num('ppX',38);outcome('87.83')
 see('nsAngle')
 assert '1.018' in page.inner_text('#summary')
 click('.key',1)
 assert page.is_visible('#n-opacity')
 click('#timePlay');page.wait_for_timeout(540);click('#timePlay');outcome('87.83')
 page.fill('#timeNumber','2050');page.press('#timeNumber','Enter')
 assert page.locator('#timeNumber').input_value()=='2050'
 click('[data-mark=euv]')
 click('#sections button',4);assert page.is_visible('#timeDeck') and not page.is_visible('#nsPanels')
 outcome('87.83')
 click('#enterNs');outcome('87.83')
 click('#resolvedToggle');assert not page.is_visible('#nsPanels')
 click('#reset');outcome('206.27')
 click('#enterNs');outcome('123.88');assert '206.27 W' in page.inner_text('#readout');assert '外推' in page.inner_text('#readout')
 click('#reset');outcome('206.27')
 page.set_input_files('#file','examples/plasma.json')
 page.wait_for_selector('#nsPanels')
 outcome('130.60')
 click('#analysisToggle');click('#audit');click('[data-audit]',4)
 see('nsScan')
 assert '1.11–1.91' in page.inner_text('#content')
 with page.expect_download() as dl:click('#saveScan')
 assert dl.value.path().read_bytes()==Path('docs/validation/S42-scan.csv').read_bytes()
 click('[data-scan]',0);outcome('55.60')
 assert '外推' not in page.inner_text('#readout')
 page.select_option('#group','0')
 num('seed',0)
 assert '主激光关闭' in page.inner_text('#readout') and page.locator('[data-mark=euv]').count()==0
 click('#scenarios');click('.option',17);outcome('130.60')
 for w in (1000,850,821,390,360):
  page.set_viewport_size({'width':w,'height':820})
  if w<821:click('#mobile button',1)
  see('ns'+str(w))
  assert page.evaluate("[...document.querySelectorAll('#switches,#sections,#timeTicks,#nsPanels,#summary')].every(x=>x.scrollWidth<=x.clientWidth+1)")
  if w<821:
   click('#openAll')
   assert page.evaluate("document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth+1")
   click('#close')
 assert not errs,errs
 print('plasma OK')
 b.close()
