"""Single-source instrument and rig synchronization. No outbound requests."""
import os, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

def run(b,renderer):
 p=b.new_page(offline=True,viewport=dict(width=1440,height=936))
 p.set_default_timeout(11500)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('request',lambda req:errors.append(req.url) if req.url.startswith('http') else None)
 doc=Path('preview/EUV-Lab-Metrology.html').read_bytes()
 p.set_content(doc.decode())
 p.wait_for_selector('#epdscope')
 assert p.get_attribute('#space','data-renderer')==renderer
 click=p.click
 def wait():
  p.evaluate('()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))')
  assert not errors,errors
 def view():
  wait()
  times=p.evaluate("[+document.querySelector('#timeDeck').dataset.ns,...Array.from(document.querySelectorAll('#timeImages canvas,#pcams canvas,#epdscope,#livePower'),e=>+e.dataset.time)]")
  assert len(times)==7 and len(set(times))==1,times
  values=list(map(float,p.get_attribute('#epdscope','data-values').split(',')))
  assert values[0]==float(p.get_attribute('#livePower','data-kw'))
  sums=p.evaluate("""[...document.querySelectorAll('#pcams canvas')].map(c=>c.getContext('2d').getImageData(20,30,360,180).data.reduce((s,x,i)=>s+x*(i%57),0))""")
  return times[0],values,sums
 def capture(label):
  p.screenshot(path='scratch/live-'+renderer+'-'+label+'.png')
 def checkports(n):
  wait()
  tags=p.locator('[data-probe]:visible')
  assert tags.count()==n,tags.count()
  coords=tags.evaluate_all("""a=>a.map(v=>{const r=v.getBoundingClientRect();return [r.x,r.y,r.width,r.height,v.textContent]})""")
  for i,(x,y,w,h,k) in enumerate(coords):
   for X,Y,W,H,K in coords[:i]:
    assert abs(x-X)>=min(w,W) or abs(y-Y)>=min(h,H),(k,K,coords)
 a=view();assert abs(a[0]-2024.0703125)<1e-8 and round(a[1][0],1)==297.7
 assert len(a[1])==5 and a[2][0]!=a[2][1]
 checkports(8);capture('peak')
 click('[data-mark=rp]');pre=view();assert not any(pre[1]) and pre[2][0]==pre[2][1]
 click('[data-mark=mp]');start=view();assert not any(start[1])
 click('[data-mark=peak]');peak=view();assert 0<peak[1][0]<a[1][0] and peak[2]!=a[2]
 click('[data-mark=end]');tail=view();assert tail[1][0]<1 and tail[2]!=a[2]
 click('[data-mark=euv]');assert a==view()
 click('[data-probe=P2]');assert p.is_visible('#pcams [data-port=P2].chosen')
 click('#pcBig');assert p.locator('.zoomPC canvas').count()==2;click('#close')
 p.select_option('#pcBand','euv');assert view()[2]!=a[2];p.select_option('#pcBand','broad')
 click('#moreMeter');assert p.get_attribute('#mtPorts [aria-pressed=true]','data-id')=='P2'
 assert p.input_value('#mtGate')=='cursor' and '2024.07' in p.inner_text('#mtTime')
 p.select_option('#mtGate','full');assert '整发' in p.inner_text('#mtTime')
 click('#close')
 click('[data-mark=mp]');click('#moreMeter');assert '无发光' in p.inner_text('#mtNote') or '无信号' in p.inner_text('#mtNote')
 click('#close');click('[data-mark=euv]')
 p.select_option('#liveLayout','asml');checkports(10);assert len(view()[1])==7
 click('[data-probe=E6]');click('#moreMeter')
 assert p.get_attribute('#mtPorts [aria-pressed=true]','data-id')=='E6'
 assert '2024.07' in p.inner_text('#mtTime') and 'kW/sr' in p.inner_text('#mtTime')
 click('#close')
 for axis in 'yxz':
  click('[data-align-axis='+axis+']');checkports(10)
 click('#cameraReset')
 click('#showProbe');checkports(0);click('#showProbe');checkports(10)
 # In v5.5 the two clean views retain all ten sightlines, without housings.
 for mode in ['minimal','pure']:
  click('[data-mode='+mode+']');checkports(10);assert view()[0]==a[0]
  assert p.get_attribute('#space','data-probe-bodies')=='0'
  assert p.locator('[data-sight]:visible').count()==10
  assert 'plasma' in p.get_attribute('#space','data-matter')
 click('[data-mode=solid]');checkports(10)
 scope=p.locator('#epdscope')
 box=scope.bounding_box()
 x,y=box['x']+33,box['y']+box['height']*.41
 width=box['width']-85
 p.mouse.move(x+width*.18,y);p.mouse.down();p.mouse.move(x+width*.42,y,steps=3);p.mouse.up()
 b1=view();assert 2031<b1[0]<2035 and b1[2]!=a[2],b1
 scope.press('ArrowRight');assert abs(view()[0]-b1[0]-.203125)<.0001
 capture('six')
 with p.expect_download() as dl:click('#liveCSV')
 lines=dl.value.path().read_text(encoding='utf-8-sig').splitlines()
 assert len(lines)==385 and all(len(row.split(','))==9 for row in lines)
 assert abs(sum(float(row.split(',')[2])*.203125*.001 for row in lines[1:])-5.554977123209885)<1e-8
 p.select_option('#liveLayout','schupp');checkports(8)
 click('[data-mark=euv]');p.fill('#n-x','85');p.press('#n-x','Enter')
 after=view();assert after[2]!=a[2] and after[1][0]!=a[1][0]
 click('#shotAbout');click('#timeHelp');assert 'S71' in p.inner_text('dialog');click('#close')
 click('#export')
 with p.expect_download() as dl:p.locator('.option').last.click()
 assert dl.value.path().read_bytes()==doc
 click('#sections button:first-child');wait()
 assert p.is_visible('#epdscope')
 click('#analysisToggle');click('#report');assert p.is_visible('[data-report="1"]');click('#close')
 click('#panelNav button:first-child');assert p.is_visible('#tiles')
 click('#liveEntry');assert p.is_visible('#epdscope')
 click('[data-probe=S2]');assert p.is_visible('#timeImages [data-port=S2].chosen')
 click('#sections button:nth-child(4)');wait();assert p.is_visible('#pcams')
 capture('chamber')
 scope.press('Home');home=view()
 click('#liveFocus');assert home==view()
 for w in [1280,1051,960,821,390,320]:
  p.set_viewport_size(dict(width=w,height=825));wait()
  assert p.evaluate('document.body.scrollWidth<=innerWidth+1'),w
  assert p.locator('#epdscope').bounding_box()['width']>=240
  assert p.evaluate("""[...document.querySelectorAll('#meterTitle,.timeHeader,.metersLabel')].every(v=>v.scrollWidth<=v.clientWidth+1)"""),w
 p.close()
 print(renderer,'live gates, 4/6 waveform cursor, power integral, 3D probe selection, axes, handoff, downloads and breakpoints OK',flush=True)
Path('scratch').mkdir(exist_ok=True)
with sync_playwright() as pm:
 for renderer,args in [('canvas2d',['--disable-webgl']),('webgl2',['--enable-unsafe-swiftshader','--use-angle=swiftshader'])]:
  if len(sys.argv)>1 and sys.argv[1]!=renderer:continue
  b=pm.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=args)
  run(b,renderer);b.close()
