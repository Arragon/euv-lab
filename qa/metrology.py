from playwright.sync_api import sync_playwright
from pathlib import Path
import os, math
Path('scratch').mkdir(exist_ok=True)
with sync_playwright() as pm:
 b=pm.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--disable-webgl'])
 page=b.new_page(offline=True,viewport={'width':1440,'height':920})
 errs=[]
 page.on('pageerror',lambda x: (errs.append(str(x)),print('ERR',x,flush=True)))
 page.set_default_timeout(5000)
 page.set_content(Path('preview/EUV-Lab-FocusUp.html').read_text())
 page.wait_for_selector('#load',state='hidden')
 click=page.click
 val=lambda:page.inner_text('#mtValues')
 def see(n):
  page.wait_for_timeout(110)
  page.screenshot(path='scratch/'+n+'.png')
  print(n,page.inner_text('#mtNote') if page.is_visible('#mtNote') else '',flush=True)
  assert page.evaluate('document.body.scrollWidth<=innerWidth')
  assert page.locator('dialog[aria-labelledby=dialogTitle]').evaluate('d=> d.scrollWidth<=d.clientWidth+1')
 click('#layoutToggle');click('#metrology');see('mtS')
 init=val()
 click('[data-id=S1]');assert val()!=init
 click('[data-time=pp]');see('mtPP')
 click('[data-time=rp]');assert 'NaN' not in val()
 click('[data-time=mp]')
 click('[data-channel=PCAM]');see('mtP')
 default=val();click('[data-id=P2]');assert val()!=default
 page.select_option('#mtMode','euv');page.select_option('#mtGate','peak')
 see('mtBand')
 with page.expect_download() as res:click('#mtSave')
 data=res.value.path().read_text().splitlines()
 assert len(data)==261 and all(len(line.split(','))==401 for line in data)
 init=val()
 page.locator('#mtLever').press('Home');assert init!=val()
 click('#mtUndo');assert init==val()
 click('[data-channel=EPD]');see('mt4')
 page.select_option('#mtLayout','asml');click('[data-id=E6]');see('mt6')
 with page.expect_download() as res:click('#mtSave')
 data=res.value.path().read_text().splitlines()
 assert len(data)==385 and all(len(line.split(','))==7 for line in data)
 page.select_option('#mtLayout','schupp');click('[data-id=E4]');see('mtE')
 assert page.locator('#mtPorts button').count()==4
 click('#mtSource summary')
 for w in [1024,840,390,320]:
  page.set_viewport_size({'width':w,'height':824})
  see('mt'+str(w))
 click('#close');see('mtSmall')
 assert not errs,errs
 b.close()
