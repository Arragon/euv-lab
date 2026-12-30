"""Exercise the chamber inset on a private origin, with no service or external assets."""
from pathlib import Path
import os,sys,json,math
from playwright.sync_api import sync_playwright
os.chdir(Path(__file__).resolve().parents[1])
gl='webgl2' in sys.argv
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'] if gl else ['--disable-webgl'])
 p=b.new_page(viewport=dict(width=1366,height=768),accept_downloads=True)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.set_default_timeout(12000)
 html=Path('preview/EUV-Lab-Chamber.html').read_bytes()
 def handle(route):
  if route.request.url=='https://lab.invalid/':route.fulfill(body=html,content_type='text/html; charset=utf-8')
  else:errors.append(route.request.url);route.abort()
 p.route('**/*',handle)
 p.goto('https://lab.invalid/');p.wait_for_selector('#zoomChamber')
 local='[data-window=TARGET]'
 canvas=local+' canvas'
 click,a=p.click,p.get_attribute
 def ready():
  p.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))))')
  assert not errors,errors
 def box(sel):return p.locator(sel).first.bounding_box()
 def pose():return [a(canvas,'data-'+k) for k in ['direction','up','mag','pivot']]
 def clock(ns):
  ready()
  for s in [canvas,'#epdscope','#pcams canvas','#timeImages canvas','#livePower']:
   assert abs(float(a(s,'data-time'))-ns)<.001,(s,ns,a(s,'data-time'))
  assert float(p.input_value('#timeNumber'))==ns
 def drag(sel,x,y):
  r=box(sel);u=r['x']+r['width']/2;v=r['y']+r['height']/2
  p.mouse.move(u,v);p.mouse.down();p.mouse.move(u+x,v+y,steps=6);p.mouse.up();ready()
 def place(where):
  click(local+' [data-action=place]');click(local+' [data-where='+where+']');ready()
  assert a(local,'data-place')==where
 def export():
  click('#layoutToggle')
  with p.expect_download() as dl:click('#winExport')
  p.keyboard.press('Escape')
  return json.loads(dl.value.path().read_text())
 def compare(u,v):
  for k in ('dir','up','offset'):assert all(abs(x-y)<1e-7 for x,y in zip(u[k],v[k])),(k,u[k],v[k])
  assert abs(u['mag']-v['mag'])<1e-7
 ready()
 p.press('#space','y');click('#plus');ready()
 rect=box('#space');time=box('#timeDeck')
 click('#zoomChamber');clock(2000)
 assert a(local,'data-place')=='right' and box('#timeDeck')==time and p.is_visible('#leaders')
 assert box('#space')['x']+box('#space')['width']<=box(local)['x']
 assert a(canvas,'data-renderer')==('webgl2' if gl else 'canvas2d')
 assert a(canvas,'data-markers')=='pp rp mp' and a(canvas,'data-ghosts')=='3'
 assert a('[data-impact=pp]','data-inside')=='out'
 assert a('[data-impact=mp]','data-inside')=='in'
 saved=export()['chamber']
 old=pose()
 drag(canvas,25,17);assert pose()!=old
 click(local+' [data-cam=plus]');ready()
 assert float(a(canvas,'data-mag'))>1
 compare(saved,export()['chamber'])
 fixed=pose()
 for k,ns in [('pp',0),('rp',1840),('mp',2000)]:
  click('[data-impact='+k+']');clock(ns)
  assert pose()==fixed and a('[data-impact='+k+']','aria-pressed')=='true'
 click('[data-mark=euv]');clock(float(p.input_value('#timeNumber')))
 click('[data-toggle-trail]');ready()
 assert a(canvas,'data-trail')=='false' and a('#space','data-trail')=='false' and a(canvas,'data-ghosts')=='3'
 click('[data-toggle-ghosts]');ready()
 assert a(canvas,'data-ghosts')=='0' and a(canvas,'data-markers')=='mp'
 click('#rayMenu');click('#shotGhosts');click('#closeLayers');ready()
 assert p.is_checked('[data-toggle-ghosts]') and a(canvas,'data-ghosts')=='3'
 click('[data-coords]');assert a('[data-coords]','aria-pressed')=='true'
 click(local+' [data-cam=light]');ready()
 assert a(canvas,'data-markers')=='' and a('#space','data-chamber-axes')=='2'
 click(local+' [data-cam=light]')
 click('#rpToggle');ready();assert box('#timeDeck')==time and p.is_disabled('[data-impact=rp]') and a(canvas,'data-ghosts')=='2'
 click('#rpToggle');ready();assert box('#timeDeck')==time and p.is_visible('#epdscope')
 click('[data-impact=mp]');clock(2000)
 old=a('[data-impact=mp]','data-center')
 p.fill('#n-ppX','8');p.press('#n-ppX','Enter');ready()
 assert a('[data-impact=mp]','data-center')!=old and a('[data-impact=pp]','data-inside')=='in'
 p.fill('#n-delay','2.5');p.press('#n-delay','Enter');clock(2500)
 assert float(a('[data-impact=rp]','data-ns'))==2340
 print('PASS independent pose, gate alignment, source masks, PP steering and delay',flush=True)
 place('left');place('bottom')
 assert box(canvas)['height']>110
 place('float')
 pos=box(local);assert pos['y']+pos['height']<=box('#timeDeck')['y']+1
 drag(local+' .winMove',-140,12)
 assert box(local)['x']<pos['x']-100
 drag(local+' [data-edge=se]',65,36)
 assert box(local)['width']>=pos['width']+60
 click(local+' [data-action=grow]');click(local+' [data-action=grow]');ready()
 place('right')
 click('#layoutToggle');p.fill('#layoutName','打靶检查');click('#saveLayout button');p.keyboard.press('Escape')
 last=export()
 assert last['windows'][0]['view']['contacts'] and not last['windows'][0]['view']['trail']
 click(local+' [data-action=close]');ready()
 assert box('#space')==rect and not p.is_visible(local),(rect,box('#space'),p.is_visible(local),time,box('#timeDeck'))
 click('#layoutToggle');click('.wmRecall');ready()
 assert a(local,'data-place')=='right'
 restored=export();compare(last['chamber'],restored['chamber']);compare(last['windows'][0]['view'],restored['windows'][0]['view'])
 p.reload();p.wait_for_selector(canvas);ready()
 assert not p.is_checked('[data-toggle-trail]') and a('[data-coords]','aria-pressed')=='true'
 compare(last['chamber'],export()['chamber'])
 for w,h in [(1280,720),(1440,900),(1920,1080)]:
  p.set_viewport_size(dict(width=w,height=h));ready()
  assert box(local)['y']+box(local)['height']<=box('#timeDeck')['y']+1 and box(canvas)['height']>=128
  assert p.evaluate("[...document.querySelectorAll('.targetRow,.targetHead,.targetBody .camBar')].every(e=>e.scrollWidth<=e.clientWidth+1)")
 print('PASS docking, resize, saved layouts and desktop sizes',flush=True)
 click('[data-source=replay]');p.set_input_files('#runFile','fixtures/shots.json')
 p.wait_for_function("document.querySelector('#recordRail').max==='14'")
 if p.is_visible('#dataBar'):click('#clockOpen')
 click('[data-layer=source]');ready()
 assert a(canvas,'data-source-only')=='true' and p.is_visible('.targetEmpty') and a(canvas,'data-ghosts')=='0'
 click('[data-layer=blend]');ready()
 assert not p.is_visible('.targetEmpty')
 click('[data-impact=rp]');clock(1840)
 assert p.input_value('#recordRail')=='1'
 click('#enterFu');ready()
 assert p.is_visible(local);click('#popScene');ready()
 assert p.is_visible('[data-window=V1] canvas')
 click('[data-impact=mp]');clock(2000)
 assert float(a('[data-window=V1] canvas','data-time'))==2000
 assert not errors,errors
 print('PASS recorded gates, source-only handling, FocusUp coexistence and second camera',flush=True)
 b.close()
