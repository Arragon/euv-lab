import os
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pm:
 b=pm.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--disable-webgl'])
 p=b.new_page(offline=True,viewport={'width':1440,'height':900})
 p.set_default_timeout(21000)
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.route('https://lab.invalid/*',lambda r:r.fulfill(body=Path('preview/EUV-Lab-'+r.request.url.split('/')[-1]+'.html').read_bytes(),content_type='text/html; charset=utf-8'))
 p.goto('https://lab.invalid/Metrology')
 click=p.click;wait=p.wait_for_function
 wait('!!window.EUVConfig')
 def apply(vals):
  p.evaluate("(v)=>EUVConfig.stage({format:'euv-lab/config@1',name:'view',values:v})",vals)
  click('#cfgPreview');click('#cfgApply');p.wait_for_selector('#configPanel',state='hidden');p.wait_for_timeout(400);assert not errors,errors
 click('[data-probe=P1]');p.wait_for_selector('#observer')
 def pose():return p.get_attribute('#axisDock','data-direction')
 a=pose();apply({'cymer.P1.theta':118,'cymer.P1.phi':155,'pcam.span':750})
 print('PCAM',a,pose(),p.inner_text('#pcams [data-port=P1] span'),p.get_attribute('#sightPlane','data-span'),p.get_attribute('#sightPlane','data-aligned'))
 assert a!=pose() and '118' in p.inner_text('#pcams [data-port=P1] span') and p.get_attribute('#sightPlane','data-span')=='750,487.5'
 click('[data-probe=E1]');wait("document.querySelector('#epdTrace').dataset.omega")
 def omega():return float(p.get_attribute('#epdTrace','data-omega'))
 a=omega();apply({'cymer.E1.distance':600,'cymer.E1.theta':75})
 print('EPD',a,omega(),p.inner_text('#epdAngles'))
 assert omega()<a and '75°' in p.inner_text('#epdAngles')
 p.goto('https://lab.invalid/Regression')
 wait("!!window.EUVConfig&&document.querySelector('#regBatch')?.textContent==='重新计算'")
 old=p.evaluate("EUVConfig.state()")
 apply({'inputs.seed':59,'schupp.S1.theta':88})
 wait("document.querySelector('#regBatch')?.textContent==='重新计算'")
 after=p.evaluate("EUVConfig.state()")
 assert after['frame']==old['frame'] and after['model']['inputs']['seed']==59
 assert not errors,errors
 print('PASS PCAM, EPD active pose and B-only application')
 b.close()
