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
 baseline=page.inner_text('#results')
 def nav(i):click('[data-audit]',i)
 def content():return page.inner_text('.auditBody')
 def noClip():
  assert page.evaluate("['header','dialog','#content','.auditBody'].every(s=>{const a=document.querySelector(s);return a.scrollWidth<=a.clientWidth+1})")
 click('#analysisToggle');click('#audit')
 assert all(v in content() for v in ['46.03%','382.17','206.27','3.85','179.75'])
 see('audit-difference')
 nav(1);page.fill('#auditSpeed','75')
 assert '302.43' in content();see('audit-radius')
 nav(2)
 assert '328.17' in content() and '30.12%' in content() and '2.72%' in content()
 page.fill('#testCE','4');page.fill('#testEta','20')
 assert '244.22' in page.inner_text('#testOutput')
 with page.expect_download() as file:click('#exportAudit')
 file.value.save_as('scratch/validation.csv')
 assert 'IF_power,206.27' in Path('scratch/validation.csv').read_text()
 nav(3);assert '43 W' in content()
 click('#close');assert page.inner_text('#results')==baseline
 num('x',100);click('#analysisToggle');click('#audit');nav(2);assert '139.19' in content()
 click('#close');click('#reset');page.select_option('#group','0')
 num('seed',0);click('#analysisToggle');click('#audit');nav(2);assert '0.00 W' in content() and '—' in content()
 click('#close');click('#reset')
 for w,h in [(1280,720),(960,800),(821,770),(390,844),(360,740)]:
  page.set_viewport_size(dict(width=w,height=h))
  click('#analysisToggle');click('#audit')
  for j in [0,1,2,3,4]:
   nav(j);noClip()
   if j==2 and w in [1280,390]:see('audit'+str(w))
  click('#close')
 assert not errs
 print('validation panel OK')
 b.close()
