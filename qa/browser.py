from playwright.sync_api import sync_playwright
import sys,json,os,re
from pathlib import Path
url=os.getenv("URL","http://127.0.0.1:3000")
Path('scratch').mkdir(exist_ok=True)
with sync_playwright() as pm:
 b=pm.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 page=b.new_page(viewport={'width':1440,'height':900},accept_downloads=True)
 errs=[]
 page.on('pageerror',lambda x: (errs.append(x),print('ERR',x,flush=True)))
 page.on('console',lambda x:print(x.text[:200],flush=True))
 page.set_default_timeout(13000)
 page.goto(url)
 page.locator('#load').wait_for(state='hidden')
 page.wait_for_timeout(400)
 def shot(name):
  if name in ['desktop','laptop','tablet','mobile']:
   assert page.locator('.tag:visible').count()==6,(name,page.locator('.tag:visible').count())
  if name=='cam':assert abs(page.evaluate('let c=document.querySelector(\'#content canvas\'); c.width/c.height-c.clientWidth/c.clientHeight'))<.01
  assert page.evaluate('document.body.scrollWidth<=window.innerWidth')
  assert page.evaluate("Array.from(document.querySelectorAll('.metric,.sliderTop')).every(el=>el.scrollWidth <= el.clientWidth+1)")
  page.screenshot(path='scratch/'+name+'.png',full_page=True)
  print(name,page.evaluate("({width:document.body.scrollWidth,height:document.body.scrollHeight,asideOverflow:document.querySelector('aside').scrollHeight-document.querySelector('aside').clientHeight})"),flush=True)
 def click(s):page.locator(s).first.click()
 shot('desktop')
 for name,w,h in [('laptop',1280,720),('tablet',960,800),('mobile',390,844)]:
  page.set_viewport_size(dict(width=w,height=h))
  page.wait_for_timeout(400)
  shot(name)
 click('[data-tab="1"]');shot('mobilecam');click('[data-tab="0"]')
 page.set_viewport_size(dict(width=1440,height=900));page.wait_for_timeout(250)
 def read():return page.locator('#results').inner_text().replace('\n',' ')
 baseline=read();print('baseline',baseline,flush=True);assert '206.27' in baseline
 page.fill('#n-x','100');page.press('#n-x','Enter');assert '139.19' in read()
 assert '67.08 W' in read() and '9.93' in read() and '16.20 百分点' in read()
 shot('offset');click('#near');shot('near');click('#near');click('#pointDetails')
 assert '零指向' in page.inner_text('#content') and '14.58' in page.inner_text('#content')
 click('#close')
 click('#flow');assert '33.66' in page.locator('#content').inner_text()
 page.keyboard.press('Escape')
 click('#play');page.wait_for_timeout(180);click('#play')
 click('#export')
 with page.expect_download() as dl:click('.option')
 path='scratch/replay.json';dl.value.save_as(path)
 assert json.load(open(path))['inputs']['y']==100
 click('#reset');assert baseline==read()
 page.set_input_files('#file',path);page.wait_for_function("document.querySelector('#n-x').value==='100'")
 page.fill('#n-x','650');page.press('#n-x','Enter');assert page.input_value('#n-x')=='100'
 click('#zero');assert read()==baseline
 pad=page.locator('#pad')
 bounds=pad.bounding_box()
 cx=bounds['x']+.5*bounds['width'];cy=bounds['y']+.5*bounds['height']
 page.mouse.move(cx,cy);page.mouse.down()
 page.mouse.move(cx+.13*bounds['width'],cy-.10*bounds['height'],steps=4)
 page.mouse.up()
 x,y=map(float,[page.input_value('#n-x'),page.input_value('#n-y')])
 assert 120<=x<=140 and -110<=y<=-90,(x,y)
 assert '206.27' not in read()
 page.press('#pad','ArrowLeft');assert float(page.input_value('#n-x'))==x-5
 page.press('#pad','Home');assert read()==baseline
 page.select_option('#group','3')
 page.fill('#n-err','60');page.press('#n-err','Enter')
 page.fill('#n-delay','1.25');page.press('#n-delay','Enter')
 click('#align')
 assert page.input_value('#n-x')=='120' and float(page.input_value('#n-y'))==0
 assert '0.0 µm' in page.locator('[data-metric="delta"]').inner_text()
 click('#zero');assert page.input_value('#n-err')=='60'
 assert page.input_value('#n-x')=='0' and page.input_value('#n-y')=='0'
 click('#localReset');assert read()==baseline
 page.select_option('#group','5');page.fill('#s-speed','600')
 page.fill('#s-x','100')
 assert '4.97' in read() and '139.19' in read()
 click('#pointDetails');assert '7.36' in page.inner_text('#content')
 click('#close');click('#reset')
 page.select_option('#group','0');page.fill('#s-seed','0');assert '0.0' in read() and '关闭' in page.locator('#readout').inner_text()
 click('#reset');click('#layoutToggle');click('#diagnose');click('[data-s="3"]');shot('cam')
 click('#close');click('#analysisToggle');click('#docs');click('[data-doc="2"]')
 # The published S1–S72 index includes the time-resolved imaging references.
 index=re.findall(r'^### S(\d+)　[^\n]+\n\n\[.*?\]\((.+)\)$',Path('docs/SOURCES.md').read_text(),re.M)
 assert [int(i) for i,_ in index]==list(range(1,73))
 assert page.locator('#content a').evaluate_all("links=>links.map(a=>a.getAttribute('href'))")==[link for _,link in index]
 page.fill('.sourceFind input','S72')
 assert page.locator('#sourceResults a:visible').count()==1
 assert page.locator('#sourceResults a:visible').get_attribute('href')==index[-1][1]
 page.fill('.sourceFind input','S1')
 assert page.locator('#sourceResults a:visible').count()==1
 page.fill('.sourceFind input','missing source text')
 assert page.is_visible('#sourceResults>p')
 click('.sourceFind button')
 assert page.locator('#sourceResults a:visible').count()==72
 click('#close')
 for j in range(6):
  page.select_option('#group',str(j));assert page.locator('#axes .slider').count()==2 and page.locator('#controls .slider').count()>=2
 click('#view');page.locator('.option').nth(4).click()
 assert 'EUV' in page.inner_text('#view')
 click('#cutaway');click('#cutaway');click('#fit');click('#expand');page.keyboard.press('Escape')
 click('#light');click('#light');click('#label');click('#label')
 click('#scenarios');page.locator('.option').nth(5).click();assert '7.36' in read()
 for j in [1,2]:
  click('#export')
  with page.expect_download() as dl:page.locator('.option').nth(j).click()
  dl.value.save_as('scratch/'+dl.value.suggested_filename)
 click('#reset')
 assert not errs
 print('actions verified',flush=True)
 b.close()
