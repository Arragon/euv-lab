"""End-to-end checks of desktop tabs, editor and paired sources on an isolated offline origin."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
os.chdir(Path(__file__).resolve().parents[1])
Path('scratch').mkdir(exist_ok=True)
with sync_playwright() as pm:
 b=pm.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--disable-webgl'])
 p=b.new_page(offline=True,viewport={'width':1440,'height':900},reduced_motion='reduce',accept_downloads=True)
 p.set_default_timeout(12000)
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.route('https://lab.invalid/',lambda r:r.fulfill(body=Path('preview/EUV-Lab-Regression.html').read_bytes(),content_type='text/html; charset=utf-8'))
 p.goto('https://lab.invalid/')
 click,wait=p.click,p.wait_for_function
 def done():
  wait("document.querySelector('#regBatch')?.textContent==='重新计算'")
  assert not errors,errors
 def snap(name):
  p.mouse.move(2,2);p.wait_for_timeout(100)
  p.screenshot(path='scratch/workspace-'+name+'.png')
 def box(s):return p.locator(s).first.bounding_box()
 def drag(s,dx=0,dy=0,to=None,cancel=False):
  r=box(s);assert r,s
  x=r['x']+r['width']*.5;y=r['y']+r['height']*.5
  p.mouse.move(x,y);p.mouse.down();p.mouse.move(*(to or (x+dx,y+dy)),steps=7)
  if cancel:p.keyboard.press('Escape')
  p.mouse.up();p.wait_for_timeout(140)
 def pane(k):return '[data-window='+k+']'
 def tab(k):return '.measureWin:visible [data-tab='+k+']'
 def group(k,target):
  click(pane(k)+' [data-action=place]')
  p.select_option(pane(k)+' [data-join]',target)
  p.wait_for_selector(tab(target))
 def launch(k):
  click('#regCompare');click('#regViews [data-reg='+k+']')
  p.wait_for_selector(pane(k))
 def menu():
  if not p.is_visible('#layoutMenu'):click('#layoutToggle')
 def place(side):
  menu();click('#layoutMenu [data-editor-place='+side+']');p.keyboard.press('Escape');p.wait_for_timeout(100)
 def editor():return p.get_attribute('main','data-editor-place')
 def current():return (p.locator('#axes input[type=number]').first.input_value(),p.inner_text('#regStamp'),p.inner_text('[data-metric=ifW] .refValue'))
 def header():
  rects=[box(x) for x in ['#mini','#regOpen','#regCompare','#analysisToggle','#layoutToggle','#panelToggle']]
  assert all(a['x']+a['width']<=b['x']+.25 for a,b in zip(rects,rects[1:])),rects
  return rects
 done();snap('main')
 assert not p.is_visible('#sourceMode') and p.inner_text('#regSourceName')=='虚拟样例'
 assert p.is_visible('#regLocal')
 orig=current()
 field=p.locator('#axes input[type=number]').first
 baseModel=p.inner_text('[data-metric=ifW] .value')
 h=header();field.fill('42');field.press('Enter');done()
 assert header()==h and current()[2]==orig[2] and p.inner_text('[data-metric=ifW] .value')!=baseModel
 assert '覆盖 1 项' in p.inner_text('#regOpen')
 for option in ['history','live','gateway']:
  click('#regOpen');p.select_option('#regChoose',option);click('#cancelSource')
  assert current()[2]==orig[2] and '覆盖 1 项' in p.inner_text('#regPolicyName')
 click('#regOpen');click('#regUnpin');done();p.keyboard.press('Escape')
 assert current()==orig
 print('PASS paired header, no jumps, readonly A and B overrides')
 D=pane('DP');S=pane('DS')
 launch('DP');p.select_option('#regDP [data-layer]','diff')
 drag(D+' .winMove',385,100)
 assert box(D)['x']+box(D)['width']>box('main>aside')['x']+150
 assert p.evaluate("document.elementFromPoint(1160,405).closest('[data-window]')?.dataset.window")=='DP'
 snap('overlap')
 click('#panelToggle');assert p.is_hidden('main>aside') and box('article')['width']==1440
 click('#panelToggle');assert editor()=='right'
 launch('DS')
 r=box(D)
 drag(S+' .winMove',to=(r['x']+122,r['y']+17))
 assert p.is_hidden(D) and box(S)==r and p.is_visible(tab('DP')),(box(D),box(S),r,errors)
 click(tab('DP'));assert p.is_visible(D) and p.input_value('#regDP [data-layer]')=='diff'
 p.locator(tab('DP')).press('ArrowRight');assert p.is_visible(S)
 p.locator(tab('DS')).press('Shift+ArrowLeft')
 assert p.locator('.measureWin:visible [role=tab]').first.get_attribute('data-tab')=='DS'
 launch('DE');group('DE','DS')
 click(tab('DP'))
 assert p.locator('.measureWin:visible [role=tab]').count()==3
 drag(D+' .winBar .winMove>svg',-130,-120)
 r=box(D);assert r['x']<900
 drag(D+' [data-edge=se]',30,20);r=box(D)
 click(tab('DE'));assert box(pane('DE'))==r
 click(tab('DS'));assert box(S)==r
 snap('tabs')
 drag(tab('DS'),-350,45,cancel=True)
 assert box(S)==r and p.is_hidden(D)
 drag(tab('DE'),-390,25)
 assert p.is_visible(pane('DE')) and p.is_visible(S)
 group('DE','DS')
 click(pane('DE')+' [data-action=place]');click(pane('DE')+' [data-where=right]')
 assert p.get_attribute(pane('DE'),'data-place')=='right'
 click(tab('DP'));assert p.get_attribute(D,'data-place')=='right'
 click('#future');done();assert current()[1]!=orig[1]
 click('#past');done();assert current()==orig
 snap('docked')
 print('PASS tab drag/drop, order, switch, detach, group resize/dock and timestamp')
 menu();p.fill('#layoutName','回归联看');click('#saveLayout button')
 with p.expect_download() as download:click('#winExport')
 data=download.value.path().read_bytes()
 assert json.loads(data)['groups'][0]['active']=='DP'
 p.keyboard.press('Escape')
 p.reload();done()
 assert p.is_visible(D) and p.input_value('#regDP [data-layer]')=='diff' and p.is_visible(tab('DS'))
 click(D+' [data-action=close]');assert p.locator('.measureWin:visible [role=tab]').count()==2
 menu();click('.wmRecall');assert p.is_visible(D)
 menu();click('#clearWindows');menu();p.set_input_files('#layoutFile',dict(name='layout.json',mimeType='application/json',buffer=data))
 p.wait_for_selector(tab('DP'));p.keyboard.press('Escape')
 click(D+' [data-action=place]');click(D+' [data-detach]')
 assert p.is_visible(D) and p.locator('.measureWin:visible').count()==2
 menu();click('#clearWindows')
 click('#popScene');launch('DP')
 group('DP','V1');click(tab('V1'));assert p.is_visible(pane('V1'))
 click(tab('DP'));assert p.is_visible('#regDP')
 menu();click('#clearWindows')
 print('PASS local reload, layout export/import, close active tab and mixed views')
 click('#regCompare');click('#regSignalTabs')
 assert p.locator('.measureWin:visible [role=tab]').count()==3 and p.is_visible(D)
 click(tab('DE'));click('#regCompare');click('#regSignalTabs')
 assert p.locator('.measureWin:visible [role=tab]').count()==3 and p.is_visible(D)
 menu();click('#clearWindows')
 start=box('main>aside')['width']
 drag('#panelChrome [data-edge=w]',-55)
 a=box('main>aside')
 assert a['width']>start+42,a
 drag('#panelChrome [data-edge=w]',-30,cancel=True)
 assert box('main>aside')==a
 drag('#point h2',-210,60)
 assert editor()=='float'
 drag('#panelChrome [data-edge=nw]',-32,80)
 assert box('main>aside')['width']>a['width']+20
 drag('#panelChrome .winMove',182,-36)
 snap('float')
 drag('#panelChrome .winMove',to=(10,235))
 assert editor()=='left'
 launch('DP')
 assert box(D)['x']>=box('main>aside')['width']
 click(D+' [data-action=close]');place('right')
 z=box('#sensors')['height'];drag('#meterSplit',0,-35)
 assert box('#sensors')['height']>z+20
 click('#metersFold');assert p.is_visible('#timeDeck') and not p.is_visible('#pcams')
 click('#metersFold');place('float');saved=box('main>aside')
 menu();p.fill('#layoutName','自定义');click('#saveLayout button');p.keyboard.press('Escape')
 place('hidden');assert p.is_hidden('main>aside')
 menu();p.locator('.wmRecall').first.click()
 assert editor()=='float' and box('main>aside')==saved
 p.locator('#panelChrome .winMove').press('ArrowRight')
 assert box('main>aside')['x']>saved['x']
 menu();click('#restorePanes');p.keyboard.press('Escape')
 assert box('main>aside')['width']==start and box('#sensors')['height']==z
 for w,h in [(1280,720),(1366,768),(1440,900),(1920,1080)]:
  p.set_viewport_size(dict(width=w,height=h));p.wait_for_timeout(160)
  drag('#panelChrome [data-edge=w]',to=(100,280));drag('#meterSplit',to=(300,140))
  header()
  assert p.evaluate("document.querySelector('#sensors').getBoundingClientRect().bottom<=innerHeight+1")
  assert p.evaluate("['#switches','#meterTitle','#shotActions'].every(s=>{let e=document.querySelector(s);return e.scrollWidth<=e.clientWidth+2})")
  menu();click('#restorePanes');p.keyboard.press('Escape')
 assert not errors,errors
 print('PASS editor resize, cancel, collapse, floating, left dock, bottom meters and desktop widths')
 click('#regOpen');click('#regExit')
 for mode in ['sim','live','replay']:
  click('[data-source='+mode+']')
  for w in [1152,1280,1366,1440,1920]:
   p.set_viewport_size(dict(width=w,height=768));p.wait_for_timeout(100)
   assert p.evaluate("""()=>{
    const rects=[...document.querySelectorAll('#mini,.benchHeader nav>*,.benchHeader .actions>button')].filter(e=>e.clientWidth).map(e=>e.getBoundingClientRect()).sort((a,b)=>a.left-b.left)
    return rects.every((r,i)=>r.right<=innerWidth && (!i||rects[i-1].right<=r.left+.25))
   }"""),(mode,w)
   assert p.is_visible('#layoutToggle span') or p.is_visible('#layoutToggle>svg:first-child')
 assert not errors,errors
 print('PASS clock, mode switch and layout controls after leaving regression')
 b.close()
