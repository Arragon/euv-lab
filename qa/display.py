"""Desktop-only regression of the physical scene, display masks and layer panel."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

def test(browser,width,height):
    page=browser.new_page(offline=True,viewport=dict(width=width,height=height),reduced_motion="reduce")
    page.set_default_timeout(10000)
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.set_content(Path("preview/EUV-Lab-Metrology.html").read_text())
    page.wait_for_selector("#epdscope")
    click=page.click
    def wait():
        page.evaluate("()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))")
        assert not errors,errors
    def counts(lines=8,labels=8):
        wait()
        seen=[page.locator('[data-'+key+']:visible').count() for key in ('sight','probe')]
        assert seen==[lines,labels],(width,seen,(lines,labels))
        assert page.get_attribute('#space','data-probe-bodies')=='0'
    def matter(*keys):
        wait()
        actual=page.get_attribute('#space','data-matter').split()
        assert set(keys).issubset(actual),(keys,actual)
    def shots():
        return page.evaluate("""[...document.querySelectorAll('#livePower,#epdscope,#pcams canvas,#timeImages canvas')].map(n=>[n.dataset.kw,n.dataset.time,n.dataset.values,n.toDataURL?.()])""")
    def opened(on):
        assert page.is_visible('#rayPicker')==on
        assert page.get_attribute('#rayMenu','aria-expanded')==str(on).lower()
    wait()
    baseline=shots()
    page.evaluate("""()=>{
      window.boxes=[]; window.recording=true
      function tick(){
        if(!window.recording)return
        boxes.push(['#space','#rayMenu','#modes','#timeRail','#showProbe'].map(s=>{
          const {x,y,width,height}=document.querySelector(s).getBoundingClientRect()
          return [x,y,width,height]
        }).flat())
        requestAnimationFrame(tick)
      }tick()
    }""")
    click('[data-mode=minimal]');counts();matter('plasma')
    click('[data-mode=pure]');counts();matter('plasma')
    assert page.get_attribute('#rayPicker','data-filters')=='010'
    click('#rayMenu');opened(True)
    box=page.locator('#space').bounding_box()
    menu=page.locator('#rayPicker').bounding_box()
    assert box['x']+box['width']<=menu['x']<=width-menu['width'],(width,menu)
    if width==1440:page.screenshot(path='scratch/layers-55.png')
    click('#rayMenu');opened(False)
    page.press('#rayMenu','Enter');opened(True)
    page.keyboard.press('Escape');opened(False)
    assert page.evaluate("document.activeElement.id")=='rayMenu'
    click('#rayMenu')
    click('#rayAll');assert page.get_attribute('#rayPicker','data-filters')=='111'
    click('#rayAll');matter('plasma')
    assert page.get_attribute('#space','data-paths')=='0'
    click('#rayInsideOnly')
    click('[data-port-toggle=P1]');counts(7,7)
    assert not page.is_visible('[data-sight=P1]') and not page.is_visible('[data-probe=P1]')
    click('#portLines');counts(0,7)
    click('#closeLayers');click('#showProbe');counts(0,0)
    click('#showProbe');counts(0,7)
    click('#rayMenu');click('#portLines');click('#portNames');counts(7,0)
    click('#portNames');click('#portAll');counts()
    click('#portAll');counts(0,0)
    click('#light');opened(False);matter('plasma')
    assert page.get_attribute('#space','data-paths')=='0'
    assert shots()==baseline,'display changed camera, EPD or power readings'
    matrix=page.evaluate("()=>{window.recording=false;return boxes}")
    drift=max(max(seq)-min(seq) for seq in zip(*matrix))
    assert len(matrix)>10 and drift<.5,(width,drift,matrix[0],matrix[-1])
    page.select_option('#liveLayout','asml');counts(0,0)
    click('#showProbe');counts(10,10)
    click('[data-probe=E6]')
    click('#rayMenu');click('[data-port-toggle=E6]');counts(9,9)
    click('#portAll');click('#closeLayers');counts(10,10)
    page.select_option('#liveLayout','cymer');counts()
    for mark in ['pp','rp','mp','euv','end']:
        click('[data-mark='+mark+']')
        matter('tin' if mark in ('pp','rp','mp') else 'plasma')
        counts()
    click('#light');click('[data-mode=minimal]')
    assert page.get_attribute('#rayPicker','data-filters')=='110'
    click('[data-mode=pure]');click('[data-mark=euv]')
    click('#expand');click('#rayMenu');page.keyboard.press('Escape');opened(False)
    assert page.is_visible('.scene.big')
    page.keyboard.press('Escape');assert not page.is_visible('.scene.big')
    for selector,keys in [
      ('#sections button:first-child',['plasma','drops']),
      ('#sections button:nth-child(4)',['plasma','drops']),('[data-mark=rp]',['tin']),('#timeNext',['tin','mist']),
      ('#sections button:nth-child(5)',['tin','mist']),
      ('[data-mark=euv]',['plasma']),
      ('#enterNs',['plasma']),('#enterFu',['plasma']),
      ('#fuViews button:nth-child(2)',['tin']),('#fuViews button:nth-child(3)',['tin'])]:
        click(selector);matter(*keys);counts()
    assert page.evaluate('document.body.scrollWidth<=innerWidth')
    print(width,height,'OK •',len(matrix),'frames, toolbar and canvas drift',drift,'px',flush=True)
    page.close()

Path("scratch").mkdir(exist_ok=True)
with sync_playwright() as pm:
    browser=pm.chromium.launch(executable_path=os.getenv("CHROMIUM"),args=["--disable-webgl"])
    for size in [(1440,940),(1280,720),(1920,1080)]:test(browser,*size)
    browser.close()
