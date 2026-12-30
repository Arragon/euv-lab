"""Time cursor, same shutter end, orbit, clean path groups, section side and offline files."""
import os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
def run(b,renderer):
 page=b.new_page(offline=True,viewport={'width':1440,'height':905})
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('request',lambda r:errors.append(r.url) if r.url.startswith('http') else None)
 page.set_default_timeout(14000)
 page.set_content(Path('preview/EUV-Lab-Timeline.html').read_text())
 page.wait_for_selector('#timePlay')
 click=page.click
 assert page.get_attribute('#space','data-renderer')==renderer
 def wait():
  page.evaluate('()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))')
  assert not errors,errors
 def read():
  wait()
  times=page.evaluate("[+document.querySelector('#timeDeck').dataset.ns,...Array.from(document.querySelectorAll('#timeImages canvas'),c=>+c.dataset.time)]")
  assert len(times)==3 and len(set(times))==1,times
  return times[0]
 def field(s,v):
  page.fill(s,str(v));page.press(s,'Enter');wait()
 def capture(name):
  wait()
  page.screenshot(path='scratch/timeline-'+renderer+name+'.png')
 def jump(t):click('[data-mark='+t+']')
 assert read()==-200
 start=page.get_attribute('#fuScene','data-target')
 result=page.inner_text('#results')
 capture('start')
 click('#timePlay')
 page.wait_for_function("Number(document.querySelector('#timeDeck').dataset.ns)>0")
 click('#timePlay')
 q=read();page.wait_for_timeout(100);assert q==read()
 click('#timeBack');assert abs(read()-q+1)<1e-6
 click('#timeNext');assert abs(read()-q)<1e-6
 page.select_option('#timeSpeed','.25')
 page.select_option('#timeBasis','linear')
 slider=page.locator('#timeRail')
 box=slider.bounding_box()
 y=box['y']+box['height']/2
 page.mouse.move(box['x']+box['width']*.21,y)
 page.mouse.down();page.mouse.move(box['x']+box['width']*.45,y,steps=4);page.mouse.up()
 assert 650<read()<900
 page.select_option('#timeBasis','parts')
 field('#timeNumber',1350.5);assert read()==1350.5
 click('[data-align-axis=y]');wait()
 assert page.get_attribute('#axisDock','data-right')=='0,0,1'
 assert page.get_attribute('#axisDock','data-up')=='-1,0,0'
 jump('rp');assert read()==1840
 jump('mp');assert read()==2000
 assert page.get_attribute('#fuScene','data-target')!=start
 assert page.inner_text('#results')==result
 capture('side')
 click('#cameraReset')
 click('#timeROI');capture('mp')
 click('#timeLarge');assert page.locator('#timeEnlarged canvas').count()==2;click('#close')
 click('#timeWide');jump('peak');assert read()==2021
 capture('peak')
 jump('euv')
 assert 2021<read()<2040
 jump('end');assert read()==2078
 capture('end')
 click('#shotAbout');click('#timeHelp');assert 'S67' in page.inner_text('dialog');click('#close')
 click('#timeWide');click('#timeROI')
 jump('rp');click('#rpToggle');wait()
 assert page.locator('[data-mark=rp]').count()==0
 click('#rpToggle');wait()
 jump('mp');click('#shotSetup');page.fill('#n-delay','2.4');page.press('#n-delay','Enter')
 assert read()==2400,read()
 click('[data-mode=pure]');wait()
 assert page.get_attribute('#rayPicker','data-filters')=='010'
 assert int(page.get_attribute('#space','data-paths'))>0
 click('#rayMenu');click('#rayInside');wait();assert page.get_attribute('#space','data-paths')=='0'
 jump('euv');click('#rayMenu');click('#rayEUV');wait();assert int(page.get_attribute('#space','data-paths'))>0
 click('#raySystem');wait()
 click('[data-mode=pure]');wait()
 click('[data-align-axis=y]');wait()
 capture('inside')
 click('#rayMenu')
 counts=[]
 for i in range(8):
  for bit,s in enumerate(['#rayBefore','#rayInside','#rayEUV']):
   page.set_checked(s,bool(i&(1<<bit)))
  wait();counts.append(int(page.get_attribute('#space','data-paths')))
 assert counts[0]==0 and all(counts[1:]),counts
 assert counts[7]==counts[1]+counts[2]+counts[4],counts
 click('#closeLayers');capture('pure')
 click('[data-mode=solid]');click('#cameraReset');click('#cutaway')
 click('[data-align-axis=y]');wait()
 assert page.get_attribute('#cutaway','aria-pressed')=='true'
 assert page.get_attribute('#axisDock','data-facing')=='+y'
 capture('section')
 click('[data-align-axis=y]');wait()
 assert page.get_attribute('#axisDock','data-right')=='0,0,-1'
 click('#enterFu');click('#timeModeOpen');jump('mp');wait()
 click('#export')
 with page.expect_download() as download:page.locator('.option').last.click()
 assert download.value.path().read_bytes()==Path('preview/EUV-Lab-Timeline.html').read_bytes()
 for w in [1280,1051,960,821,390,320]:
  page.set_viewport_size({'width':w,'height':820})
  wait()
  assert page.evaluate('document.body.scrollWidth<=innerWidth+1'),w
  assert page.locator('#space').bounding_box()['height']>=250
  assert page.locator('#timeImages canvas').count()==2
 if renderer=='canvas2d':
  click('[data-mode=pure]');wait()
  assert page.evaluate('document.body.scrollWidth<=innerWidth+1')
  jump('end');page.select_option('#timeSpeed','2');click('#timePlay')
  page.wait_for_function("document.querySelector('#timePlay').textContent==='重播'",timeout=42000)
  assert read()>2400
 print(renderer,'synchronized gates, path counts',counts,'Y section, controls, replay OK',flush=True)
 assert not errors,errors
 b.close()
Path('scratch').mkdir(exist_ok=True)
with sync_playwright() as pm:
 for mode,args in [('canvas2d',['--disable-webgl']),('webgl2',['--enable-unsafe-swiftshader','--use-angle=swiftshader'])]:
  if len(sys.argv)>1 and sys.argv[1]!=mode:continue
  run(pm.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=args),mode)
