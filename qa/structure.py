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
 for j,name in enumerate(['laser','transport','chamber','tin']):
  click('#sections button',j+1);page.evaluate("document.getElementById('toast').hidden=true")
  see(name)
  if j>=2:click('#shotAbout')
  click('#citation');assert page.locator('#content a').count()>0;click('#close')
  if j==0:
   click('.key',2);num('g2',60);outcome('119.52');click('#reset')
  if j==1:
   num('tip',100);outcome('99.17');click('#align');assert '0.0 µm' in page.locator('[data-metric=delta]').inner_text()
   click('#reset')
  if j==2:
   num('trigger',400);outcome('144.18');click('#reset')
  if j==3:
   num('ppX',60);outcome('99.70');page.fill('#timeNumber','1000');page.press('#timeNumber','Enter')
   page.fill('#timeNumber','1920');page.press('#timeNumber','Enter');click('.key',1);see('expand')
   for i in [1,2,0]:click('#direction button',i)
   click('[data-mark=pp]');see('pp')
   click('[data-mark=euv]');see('emission')
   click('#timePlay');page.wait_for_timeout(350);click('#timePlay')
 click('#sections button');click('#reset');outcome('206.27')
 click('#scenarios');click('.option',7);outcome('99.70')
 for w,h in [(1280,720),(390,844)]:
  page.set_viewport_size(dict(width=w,height=h))
  see('detail'+str(w))
  click('#sections button',2);see('transport'+str(w));click('#sections button',4)
 assert not errs,errs
 b.close()
