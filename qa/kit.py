"""All examples and their separate single-file downloads must work without a server."""
import os,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
Path('scratch').mkdir(exist_ok=True)
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--disable-webgl'])
 ctx=browser.new_context(offline=True,accept_downloads=True,viewport={'width':1440,'height':960})
 errors=[]
 def fresh(html):
  page=ctx.new_page()
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('request',lambda r:errors.append(r.url) if r.url.startswith('http') else None)
  page.set_default_timeout(3500)
  page.set_content(html)
  assert not errors,errors
  return page
 p=fresh(Path('preview/EUV-Frontend-Kit.html').read_text())
 p.screenshot(path='scratch/kit.png')
 assert p.locator('[data-download]').count()==17
 for cmd,file in [('css','ui-kit.css'),('js','components.mjs')]:
  with p.expect_download() as d:p.click('#'+cmd)
  assert d.value.path().read_text()==Path('study/'+file).read_text()
 for el in p.locator('section:has([data-download])').all():
  key=el.get_attribute('id')
  el.locator('[data-code]').click()
  assert 'function init(' in el.locator('pre').inner_text()
  el.locator('[data-code]').click()
  with p.expect_download() as d:el.locator('[data-download]').click()
  one=fresh(d.value.path().read_text())
  assert one.locator('#demo').is_visible()
  if key=='config':
   one.fill('[aria-label="S1 极角"]','93');one.click('[data-review]')
   assert '90 ° → 93 °' in one.inner_text('output')
   one.click('[data-back]');assert one.input_value('[aria-label="S1 极角"]')=='93'
   one.click('[data-review]');one.click('[data-save]');assert '已更新 1 项' in one.inner_text('output')
   one.fill('[aria-label="MP 种子能量"]','66');one.click('[data-review]')
   assert '实时下发' in one.inner_text('output')
   one.click('[data-save]');one.wait_for_function("document.querySelector('output').textContent.includes('模拟回读一致')")
  if key=='regression':
   assert 'Δu 14 px' in one.inner_text('output')
   assert '逐帧跟随 A' in one.inner_text('[data-policy]')
   assert 'A − B 14 px' in one.inner_text('[data-values]')
   one.click('button:first-child');assert 'Δu 92 px' in one.inner_text('output')
   one.select_option('select',index=4);assert 'Dice' in one.inner_text('output')
   one.fill('[data-shift]','15');assert 'Δu 77 px' in one.inner_text('output')
   one.click('[data-unpin]');assert 'Δu 92 px' in one.inner_text('output')
   one.click('[data-compare]');assert '模型 B' in one.inner_text('output')
  if key=='module':
   one.fill('[type=number]','120');one.press('[type=number]','Enter');assert one.inner_text('output')=='60.00 µm'
   one.click('[data-reset]');assert one.inner_text('output')=='0.00 µm'
  if key=='parameter':
   one.fill('[type=number]','501');one.press('[type=number]','Enter')
   assert '保留' in one.inner_text('[role=alert]') and one.input_value('[type=number]')=='30'
   one.click('[data-pin]');one.press('[type=number]','Shift+ArrowUp')
   assert one.input_value('[type=number]')=='80' and '+50' in one.inner_text('output')
   one.press('[type=number]','Escape')
   assert one.input_value('[type=number]')=='30' and 'Δ 对 A 0' in one.inner_text('output')
  if key=='dialog':
   one.click('[data-open]');one.select_option('select',index=1);one.keyboard.press('Escape')
   assert one.inner_text('output')=='本地模型'
   one.click('[data-open]');one.select_option('select',index=1);one.click('[value=apply]');assert one.inner_text('output')=='外部模型'
  if key=='window':
   one.click('[data-trail]');assert not one.is_visible('[data-path]') and one.is_visible('[data-outlines]')
   one.click('[data-ghosts]');assert not one.is_visible('[data-outlines]')
   one.press('[role=tab][aria-selected=true]','ArrowRight')
   one.select_option('[aria-label="EPD 通道"]','E3')
   one.click('[data-view=target]');assert not one.is_checked('[data-trail]')
   one.click('[data-view=epd]');assert one.input_value('[aria-label="EPD 通道"]')=='E3'
   one.click('[data-dock]');assert one.inner_text('[data-dock]')=='浮动'
   one.click('.icon');assert not one.is_visible('[data-window]');one.click('[data-open]');assert one.is_visible('[data-window]')
  if key=='segments':
   one.press('[aria-pressed=true]','ArrowRight');assert '预光' in one.inner_text('output')
  if key=='wave':
   one.click('[aria-label=后一采样]');assert one.inner_text('output')=='MP +39 ns'
  if key=='status':
   one.select_option('select',index=3);assert '430' in one.inner_text('[role=status]')
  if key=='camera':
   one.click('button:text-is("S1")');assert 'S1' in one.inner_text('output')
  if key=='choice':
   one.select_option('select',index=3);assert 'P2' in one.input_value('[readonly]')
  if key=='commands':
   one.click('[aria-expanded]');one.keyboard.press('Escape');assert one.is_hidden('.uiMenu')
  if key=='table':
   one.fill('input','IF');assert one.locator('tbody tr:visible').count()==1
  if key=='transport':
   one.click('[data-move="10"]');assert one.inner_text('.row>output:first-of-type').startswith('11 /')
   one.click('[aria-expanded]');one.click('[data-zoom]');assert one.get_attribute('input','min')=='6'
   one.click('[data-pin]');one.keyboard.press('Escape');assert not one.is_visible('section')
  if key=='shot':
   original=one.locator('input').bounding_box()
   one.click('[aria-label="查看打靶说明"]');assert one.is_visible('[popover]')
   assert one.locator('input').bounding_box()==original
   one.keyboard.press('Escape');assert not one.is_visible('[popover]')
   one.click('[data-about]');one.click('[data-dismiss]');assert not one.is_visible('[popover]')
   one.click('[data-phase]');assert 'MP +21 ns' in one.inner_text('[data-sensor]')
   one.click('[data-next]');assert '23:59:56' in one.inner_text('[data-clock]')
   one.click('[data-t="1840"]');assert one.input_value('input')=='1840'
   assert 'MP +21 ns' in one.inner_text('[data-sensor]')
   one.click('[data-phase]');assert '1840 ns' in one.inner_text('[data-sensor]')
   one.select_option('select',index=1);assert 'LOOP' in one.inner_text('[data-clock]')
   one.select_option('select',index=2);assert '810001' in one.inner_text('[data-clock]')
  if key=='residual':
   one.click('button:text-is("偏差")');assert 'RMSE' in one.inner_text('output')
   one.select_option('select',index=1);assert '不计算偏差' in one.inner_text('output')
  if key=='actions':
   one.click('.icon');assert '新建' in one.inner_text('output')
  assert not errors,errors
  one.close()
 for w in [1280,1440,1920]:
  p.set_viewport_size({'width':w,'height':860})
  assert p.evaluate("document.body.scrollWidth<=innerWidth && [...document.querySelectorAll('section')].every(s=>s.scrollWidth<=s.clientWidth+1)")
 assert not errors,errors
 # Bind two instances of the actual host adapter, including read-only state and cleanup.
 js=subprocess.check_output(['node_modules/.bin/esbuild','--bundle','--format=iife','--global-name=Kit','kit/new-module.mjs'],text=True)
 host=fresh('<style>'+Path('study/ui-kit.css').read_text()+'</style><div id="left"></div><div id="right"></div><script>'+js+'</script>')
 host.evaluate("""()=>{
   let y=30,locked=false;const listeners=new Set()
   const api={read:()=>({inputs:{y},outputs:{ifW:y/2},locked}),
     subscribe:fn=>{listeners.add(fn);return ()=>listeners.delete(fn)},
     commit:patch=>{y=patch.y;listeners.forEach(fn=>fn())}}
   window.off=[Kit.mountBeamPanel(document.querySelector('#left'),api),Kit.mountBeamPanel(document.querySelector('#right'),api)]
   window.freeze=()=>{locked=true;listeners.forEach(fn=>fn())}
   window.count=()=>listeners.size
 }""")
 assert host.locator('input[type=number]').count()==2 and host.evaluate("new Set([...document.querySelectorAll('[type=number]')].map(e=>e.id)).size===2")
 host.fill('#left input[type=number]','50');host.press('#left input[type=number]','Enter')
 assert host.inner_text('#right output')=='25.00 W'
 host.evaluate("freeze()");assert host.is_disabled('#left button')
 host.evaluate('off.forEach(fn=>fn())');assert host.evaluate('count()')==0
 assert not errors,errors
 browser.close();print('PASS · shared CSS & JS + seventeen offline component downloads + keyboard + desktop widths')
