"""Check the delivered HTML in Chromium with networking disabled."""
import math,os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright

def run(browser,mode):
    errors=[]
    p=browser.new_page(offline=True,viewport={'width':1440,'height':940})
    p.on('pageerror',lambda e:errors.append(e.stack))
    p.on('request',lambda q:errors.append(q.url) if q.url.startswith('http') else None)
    p.set_default_timeout(14000)
    p.set_content(Path('preview/EUV-Lab-Metrology.html').read_text())
    p.wait_for_selector('#epdscope')
    assert p.get_attribute('#space','data-renderer')==mode
    click=p.click
    def settle():
        p.evaluate("()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))")
        assert not errors,errors
    def tab(i):click('[data-ab-tab="'+str(i)+'"]')
    def trial(i):tab(2);click('[data-try="'+str(i)+'"]');settle()
    def load(file):
        with p.expect_file_chooser() as fc:click('#abLoad')
        fc.value.set_files(file)
        settle()
    def amount(k):
        return float(p.locator('[data-row='+k+'] td').nth(3).inner_text().replace(',',''))
    for w,h in [(1280,720),(1440,940),(1920,1080),(1366,768)]:
        p.set_viewport_size({'width':w,'height':h})
        click('#analysisToggle');click('#compareChain');settle()
        assert p.evaluate("document.querySelector('#ab').scrollWidth<=document.querySelector('#ab').clientWidth+1")
        rect=p.locator('dialog').bounding_box()
        for i in [1,2,0]:
            tab(i)
            curr=p.locator('dialog').bounding_box()
            assert abs(curr['x']-rect['x'])+abs(curr['y']-rect['y'])<1,(rect,curr)
        click('#close')
    p.set_viewport_size({'width':1440,'height':940})
    p.select_option('#liveLayout','asml')
    click('[data-epd=E6]');click('#epdSettings')
    p.fill('input[name=field]','145');click('#receiver button.primary')
    click('#timeNext')
    settle()
    before=p.get_attribute('#epdTrace','data-watts')
    beforeTime=p.get_attribute('#epdTrace','data-time')
    click('#analysisToggle');click('#compareChain');click('#abPin')
    assert 'E6' in p.inner_text('.abSensor')
    dose=amount('dose')
    expected=amount('ifW')
    trial(7)
    assert set(p.locator('[data-factor]').all_inner_texts())=={'0 W'}
    tab(0);assert dose>amount('dose') and amount('ifW')==expected
    assert abs(float(p.get_attribute('#epdTrace','data-watts'))-float(before))<1e-8
    click('#abUndo')
    for j in range(7):
        trial(j)
        if j==4:assert abs(float(p.get_attribute('#epdTrace','data-time'))-float(beforeTime)+200)<1e-7
        effects=[float(x.split(' ')[0].replace(',',''))for x in p.locator('[data-factor]').all_inner_texts()]
        if j==3 and mode=='canvas2d':p.screenshot(path='scratch/chain-budget.png')
        tab(0)
        assert abs(sum(effects)-(amount('ifW')-expected))<.02
        click('#abUndo');assert amount('ifW')==expected
        assert p.get_attribute('#epdTrace','data-time')==beforeTime
    trial(5);tab(0)
    if mode=='canvas2d':
        tab(2);p.screenshot(path='scratch/chain-trials.png');tab(0)
    current=amount('ifW')
    with p.expect_download() as download:click('#abSave')
    data=download.value.path().read_bytes()
    with p.expect_download() as out:click('#abCsv')
    csv=out.value.path().read_text()
    assert 'E6,asml' in csv and '百分点' in csv
    click('#abRestore');assert amount('ifW')==expected
    load({'name':'invalid.json','mimeType':'application/json','buffer':data.replace(b'"asml"',b'"cymer"')})
    assert '无法' in p.inner_text('#abNote')
    assert amount('ifW')==expected
    click('#close');p.select_option('#liveLayout','cymer')
    click('#analysisToggle');click('#compareChain');load({'name':'saved.json','mimeType':'application/json','buffer':data})
    p.wait_for_selector('.abSensor')
    assert amount('ifW')==current and '145' in p.inner_text('.abSensor')
    click('#abDiagnose')
    assert p.get_attribute('#epdTrace','data-time')==beforeTime,(beforeTime,p.get_attribute('#epdTrace','data-time'),__import__('json').loads(data)['epd'])
    assert p.get_attribute('#epdTrace','data-id')=='E6'
    assert '145' in p.inner_text('#epdSize') and abs(float(p.get_attribute('#epdTrace','data-watts'))-float(before))<1e-8
    click('#leavePlane')
    for stage in range(6):
        click('#analysisToggle');click('#compareChain');tab(0);p.locator('[data-locate="'+str(stage)+'"]').first.click()
        settle()
        assert p.input_value('#group')==str(stage)
        assert not p.is_visible('dialog')
    click('#analysisToggle');click('#compareChain');click('#abDiagnose');settle()
    assert p.is_visible('#epdInfo')
    click('#leavePlane')
    print(mode,'A/B ledger, 8 trials, 6 locations, file validation, saved EPD replay OK',flush=True)
    p.close()
Path('scratch').mkdir(exist_ok=True)
with sync_playwright() as pm:
    for engine,flags in [('canvas2d',['--disable-webgl']),('webgl2',['--enable-unsafe-swiftshader','--use-angle=swiftshader'])]:
        if len(sys.argv)>1 and engine!=sys.argv[1]:continue
        browser=pm.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=flags)
        run(browser,engine);browser.close()
