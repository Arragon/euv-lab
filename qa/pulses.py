from playwright.sync_api import sync_playwright
from pathlib import Path
import os
Path('scratch').mkdir(exist_ok=True)
with sync_playwright() as pm:
 b=pm.chromium.launch(executable_path=os.getenv("CHROMIUM"),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 page=b.new_page(viewport={'width':1440,'height':900})
 errs=[]
 page.on('pageerror',lambda e: (errs.append(e),print(e,flush=True)))
 page.on('console',lambda x:print(x.text[:160],flush=True) if x.type=='error' else None)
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
 click('#sections button',4)
 click('[data-beam=pp]');num('ppX',60);outcome('99.70')
 see('impact')
 click('#rpToggle')
 outcome('130.59');page.select_option('#linkMode','0')
 assert page.locator('#timeTicks button').count()==7
 outcome('140.82')
 assert page.locator('#axes #n-rpX').count()==1
 see('rarefaction')
 page.fill('#timeNumber','1952');page.press('#timeNumber','Enter');see('plume')
 click('#direction button',3);see('tracked')
 click('#direction button',0)
 click('[data-beam=mp]');click('[data-mark=mp]');see('strike')
 click('#near');assert all(a in page.inner_text('#content') for a in ['140.82','99.70','13.74','9.01','关闭 RP'])
 see('matrix');click('#close')
 click('#align');assert abs(float(page.input_value('#n-x'))+18.018)<.01
 click('#zero');outcome('140.82')
 click('[data-beam=rp]');click('#align')
 assert float(page.input_value('#n-rpX'))<0
 click('#zero')
 num('rpLead',0);outcome('99.70');assert '未触发' in page.inner_text('#readout')
 num('rpLead',160);num('rpMJ',0);outcome('99.70')
 num('rpMJ',4);num('rpX',55);num('rpY',10)
 page.press('#pad','ArrowLeft');assert page.input_value('#n-rpX')=='54'
 page.press('#pad','Home');outcome('140.82')
 click('#rpToggle');outcome('99.70')
 click('#reset');outcome('206.27')
 click('#scenarios');click('.option',15);outcome('140.82')
 click('[data-beam=mp]');click('[data-mark=mp]')
 for w,h in [(1280,720),(960,800),(390,844),(360,740)]:
  page.set_viewport_size(dict(width=w,height=h))
  page.evaluate("document.getElementById('toast').hidden=true")
  see('rp'+str(w))
  assert page.evaluate("[...document.querySelectorAll('#point,#metrics,#switches,#timeTicks')].every(x=>x.scrollWidth<=x.clientWidth+1)")
  if w<500:
   click('#mobile button',1);see('chain'+str(w));click('#mobile button')
 assert not errs,errs
 b.close()
