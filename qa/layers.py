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
 for i,name in [(1,'ghost'),(2,'minimal')]:
  click('#modes button',i);see(name)
  assert baseline==page.inner_text('#results')
  assert page.locator('.tag:visible').count()==6
  click('#label');assert page.locator('.tag:visible').count()==0;click('#label')
 click('#analysisToggle');click('#report')
 for i in [1,2,3]:
  click('[data-report="'+str(i)+'"]')
  assert '206.27' in page.inner_text('#content')
 click('#close')
 click('#sections button',5);click('#aged');outcome('116.85')
 assert '4.33' in page.inner_text('#summary')
 see('minimalfilm')
 click('#modes button',0);outcome('116.85');see('film')
 click('#analysisToggle');click('#report');assert '89.42' in page.inner_text('#content');see('report');click('#close')
 click('#export')
 with page.expect_download() as dl:click('.option',3)
 dl.value.save_as('scratch/aging.csv')
 rows=Path('scratch/aging.csv').read_text().splitlines()
 assert len(rows)==50 and rows[-1].startswith('48,4.328') and '116.85' in rows[-1]
 num('clean',.1);outcome('195.89')
 page.fill('#ageRange','0');outcome('206.27');assert page.input_value('#n-hours')=='0'
 click('#scenarios');click('.option',13);outcome('119.19')
 click('#modes button',2);click('[data-mark=mp]')
 page.evaluate("document.getElementById('toast').hidden=true");see('fragment')
 assert '36.6%' in page.inner_text('#summary')
 click('[data-mark=start]');assert '100.0%' in page.inner_text('#summary')
 click('[data-mark=mp]')
 click('#layoutToggle');click('#diagnose');click('[data-s="1"]');see('shadow');click('#close')
 click('#scenarios');click('.option',11);outcome('116.85')
 for w,h in [(1280,720),(390,844)]:
  page.set_viewport_size(dict(width=w,height=h))
  page.evaluate("document.getElementById('toast').hidden=true")
  see('film'+str(w))
  assert page.evaluate('''() => {const range=document.getElementById('age').getBoundingClientRect()
    return [...document.querySelectorAll('.key')].every(el=>{
     const a=el.getBoundingClientRect()
     return a.bottom<=range.top||a.left>=range.right||a.right<=range.left
    })}''')
  if w<820:click('[data-tab="1"]')
  see('plot'+str(w))
 assert not errs,errs
 b.close()
