"""Desktop control, shot identity, gates and layer masks, entirely offline."""
from pathlib import Path
import os,sys
from playwright.sync_api import sync_playwright
os.chdir(Path(__file__).resolve().parents[1])
webgl='webgl2' in sys.argv
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader'] if webgl else ['--disable-webgl'])
 p=b.new_page(offline=True,viewport=dict(width=1440,height=900))
 p.set_default_timeout(10000)
 err=[]
 p.on('pageerror',lambda e:err.append(str(e)))
 p.set_content(Path('preview/EUV-Lab-Metrology.html').read_text())
 p.wait_for_selector('#sourceMode')
 a,click,text,wait=p.get_attribute,p.click,p.inner_text,p.wait_for_function
 def settled():
  p.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
  assert not err,err
 def same(t):
  settled()
  times=p.evaluate("[+document.querySelector('#timeDeck').dataset.ns,...Array.from(document.querySelectorAll('#timeImages canvas,#pcams canvas,#epdscope,#livePower'),e=>+e.dataset.time)]")
  assert len(times)==7 and all(abs(v-t)<.001 for v in times),(times,t)
  assert abs(float(p.input_value('#timeNumber'))-t)<.001
 def popup():
  if not p.is_visible('#dataBar'):click('#clockOpen')
 def close():
  if p.is_visible('#dataBar'):click('#clockOpen')
 assert a('#space','data-renderer')==('webgl2' if webgl else 'canvas2d')
 assert p.is_visible('#timeDeck') and 'LOOP' in text('#clockOpen')
 assert not p.is_checked('#rayEUV') and a('#space','data-euv')=='false'
 start=p.input_value('#n-x')
 click('#quickA')
 assert 'Δ 对 A' in text('#results')
 p.press('#n-x','ArrowUp');settled()
 assert float(p.input_value('#n-x'))==float(start)+5
 p.press('#n-x','Escape');assert p.input_value('#n-x')==start
 p.press('#n-x','ArrowUp');p.press('#n-x','Enter')
 click('#returnA');assert p.input_value('#n-x')==start
 click('#returnA');assert float(p.input_value('#n-x'))==float(start)+5
 click('#returnA');click('#quickA')
 assert 'Δ 对 A' not in text('#results')
 # Locking the measurement strip must leave the scene and global cursor untouched.
 def times():
  return p.evaluate("[...document.querySelectorAll('#timeImages canvas,#pcams canvas,#epdscope'),document.querySelector('#livePower')].map(el=>+el.dataset.time)")
 click('[data-mark=mp]');same(2000)
 before=p.locator('#space').bounding_box()
 click('#gateOpen');click('#gatePreset');p.keyboard.press('Escape')
 click('[data-mark=pp]');settled()
 assert p.input_value('#timeNumber')=='0' and times()==[2000,2000,2021,2021,2021,2021]
 assert p.locator('#space').bounding_box()==before and not p.is_visible('#gatePanel')
 p.press('#epdscope','ArrowRight');settled()
 assert times()[4]>2021 and times()[4]==times()[5] and p.input_value('#timeNumber')=='0'
 click('#gateOpen');click('#gateHere');assert times()==[0]*6
 click('#gateReset');p.keyboard.press('Escape')
 click('[data-mark=pp]');same(0)
 click('#next10');same(10)
 click('#past');same(9)
 popup()
 p.fill('#quickNS','125.25');p.press('#quickNS','Enter');same(125.25)
 settled();geometry=p.locator('#space').bounding_box()
 p.select_option('#quickBasis','linear');settled()
 assert geometry==p.locator('#space').bounding_box()
 assert p.input_value('#timeBasis')=='linear'
 click('[data-quick=rp]');same(1840)
 close()
 click('#sections button:nth-child(4)');same(1840)
 assert a('#space','data-pulse')=='rp'
 chamber_pitch=a('#space','data-drop-pitch')
 click('#sections button:first-child');settled()
 assert a('#space','data-drop-pitch')==chamber_pitch
 click('#sections button:nth-child(4)');same(1840)
 assert not p.is_visible('#shotInfo') and not p.is_visible('#explain')
 before=[p.locator(x).bounding_box() for x in ['#space','#guide','#timeDeck','#sensors']]
 p.press('#shotAbout','Enter');settled()
 assert p.is_visible('#explain') and '集光镜' in text('#partName')
 tip=p.locator('#shotInfo').bounding_box()
 assert tip['y']+tip['height']<before[2]['y'] and tip['y']>=0
 assert before==[p.locator(x).bounding_box() for x in ['#space','#guide','#timeDeck','#sensors']]
 p.keyboard.press('Escape')
 assert p.evaluate("document.activeElement.id")=='shotAbout' and not p.is_visible('#shotInfo')
 click('#shotAbout');click('#shotAbout');assert not p.is_visible('#shotInfo')
 click('#shotAbout');click('#space');assert not p.is_visible('#shotInfo')
 click('[data-life=pp]');same(0)
 pre=a('#space','data-center')
 click('[data-life=mp]');same(2000)
 assert pre!=a('#space','data-center')
 click('[data-mode=minimal]');settled()
 assert a('#space','data-collector')=='false'
 assert a('#space','data-drop-scale')=='physical'
 assert a('#space','data-chamber-axes')=='2' and a('#space','data-common-axis')=='true'
 initial=float(a('#space','data-drop-diameter'))
 pitch=float(a('#space','data-drop-pitch'))
 assert abs(initial-.00085*float(a('#space','data-diameter-um')))<.00001
 assert abs(pitch/initial-float(a('#space','data-pitch-um'))/float(a('#space','data-diameter-um')))<1e-6
 click('#zoomChamber');settled()
 assert a('#zoomChamber','aria-pressed')=='true' and p.is_visible('#leaders')
 assert p.is_visible('[data-window=TARGET] canvas') and p.is_visible('#timeImages canvas')
 assert a('[data-window=TARGET] canvas','data-markers')=='pp rp mp'
 click('[data-impact=pp]');same(0)
 click('[data-impact=mp]');same(2000)
 click('#zoomChamber');settled()
 assert a('#zoomChamber','aria-pressed')=='false' and p.is_visible('#leaders')
 click('#rayMenu');assert p.is_checked('#physicalDrops')
 click('#showCurtains');click('#physicalDrops');settled()
 assert a('#space','data-curtains')=='false' and '检测光幕' not in text('#keys')
 assert a('#space','data-drop-scale')=='compressed'
 assert float(a('#space','data-drop-pitch'))<pitch
 assert float(a('#space','data-drop-diameter'))==initial
 click('#physicalDrops');settled()
 assert float(a('#space','data-drop-pitch'))==pitch
 click('#closeLayers')
 click('[data-mark=end]');same(2078)
 assert '冷却' in text('.legend')
 click('[data-mark=mp]');click('#timeNext');same(2001)
 click('#sections button:nth-child(5)');same(2001)
 click('#enterNs');same(2001)
 click('[data-mark=pp]');same(0)
 assert '距 MP' in text('#summary')
 click('#enterFu');same(0)
 assert p.is_visible('#timeDeck')
 click('#timePlay');wait("Number(document.querySelector('#timeDeck').dataset.ns)>0")
 click('#recordPlay');settled()
 assert a('#timePlay','aria-pressed')=='false'
 click('[data-source=replay]');p.set_input_files('#runFile','fixtures/shots.json')
 wait("document.querySelector('#recordRail').max==='14'")
 close();same(0)
 assert text('#clockOpen')=='23:59:55.000 UTC' and '810000' in text('#shotID')
 assert a('#clockOpen','data-utc')=='2026-01-01 23:59:55.000000123'
 click('#gateOpen');click('#gatePreset');p.keyboard.press('Escape')
 assert times()==[2000,2000,2021,2021,2021,2021]
 click('#future');settled()
 assert times()==[2000,2000,2021,2021,2021,2021]
 assert p.evaluate("[...document.querySelectorAll('#pcams canvas,#timeImages canvas,#epdscope')].every(v=>v.dataset.shot==='810001')")
 click('#gateOpen');p.select_option('#gateRefP','euv')
 assert '未报节点' in text('#gateStatusP')
 p.select_option('#gateRefP','mp');p.fill('#gateNsP','18');p.press('#gateNsP','Enter')
 assert '同发缺测' in text('#gateStatusP')
 assert p.locator('#pcams canvas[data-missing="同发缺测"]').count()==2
 p.fill('#gateNsE','-1');p.press('#gateNsE','Enter')
 assert '超出波形' in text('#gateStatusE') and a('#epdscope','data-values').split(',')[1:]==['']*4
 click('#gateReset');p.keyboard.press('Escape');click('#past');same(2030);click('[data-mark=pp]');same(0)
 click('[data-mark=rp]');same(1840)
 assert p.input_value('#recordRail')=='1' and a('#space','data-observed')
 click('[data-mark=mp]');same(2000)
 assert a('#clockOpen','data-utc').endswith('000002123') and p.input_value('#recordRail')=='2'
 click('#future');same(0)
 assert text('#clockOpen')=='23:59:55.500 UTC' and '810001' in text('#shotID')
 assert '◆' not in text('[data-mark=euv]') and '◆' in text('[data-mark=mp]')
 popup();click('#nsScope')
 click('[data-quick=mp]');same(2000)
 assert 'UTC' in text('#clockOpen')
 click('#utcScope')
 assert p.input_value('#recordRail')=='7'
 close();click('[data-source=sim]');click('#sourceSetup');p.select_option('#adapter','model');click('#useSource')
 wait("document.querySelector('#clockOpen').textContent.includes('810000') || document.querySelector('#clockOpen').textContent.includes('810001')")
 assert '模型' in text('#clockOpen')
 wait("document.querySelector('#recordRail').max>=1")
 click('#recordPlay')
 assert not err,err
 print('PASS',a('#space','data-renderer'),'UTC primary, 3 shots / 15 gates, loop, chamber geometry, layer masks, model stream')
 b.close()
