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
    def pose():
        settle()
        return p.evaluate("""()=>{
          const a=document.querySelector('#axisDock').dataset,q=document.querySelector('#fuScene').dataset
          return [a.lock,a.direction,a.up,a.right,q.tracking,+q.compression,+q.pixelsPerUm,...q.pivot.split(',').map(Number)]
        }""")
    def same(a,b):
        assert a[:5]==b[:5],(a,b)
        assert math.dist(a[5:],b[5:])<1e-6,(a,b)
        assert not p.is_visible('#observer')
    def sample(key):
        settle()
        a=p.locator('#epdTrace').evaluate('e=>({...e.dataset})')
        assert a['id']==key,a
        assert float(a['time'])==float(p.get_attribute('#timeDeck','data-ns'))==float(p.get_attribute('#epdscope','data-time'))
        assert p.get_attribute('[data-epd='+key+']','aria-pressed')=='true'
        return float(a['watts']),float(a['fraction'])
    def settings(k,num):
        click('#epdSettings')
        p.fill('#receiver input[name='+k+']',str(num))
        click('#receiver button.primary')
    before=pose()
    click('[data-probe=E1]')
    first,frac=sample('E1')
    assert first>0 and 0<frac<1 and p.get_attribute('#sightPlane','data-aligned')=='true'
    click('[data-zone="1"]')
    assert sample('E1')[0]==first
    click('[data-zone="0"]')
    p.wait_for_function("document.querySelector('#epdTrace').dataset.count==='384'",timeout=55000)
    if mode=='canvas2d':
        p.screenshot(path='scratch/epd-receiver.png')
        click('#epdSettings');p.screenshot(path='scratch/epd-settings.png');click('#close')
    import csv,io
    with p.expect_download() as out:click('#epdSave')
    rows=list(csv.DictReader(io.StringIO(out.value.path().read_text(encoding='utf-8-sig'))))
    assert len(rows)==384
    index=int(p.get_attribute('#epdTrace','data-bin'))
    assert math.isclose(float(rows[index]['received_W']),first,rel_tol=1e-8)
    for row in rows:
        val=float(row['received_W'])
        assert math.isclose(val,float(row['core_W'])+float(row['rim_W']),abs_tol=1e-12)
        assert val<=float(row['cone_W'])+1e-10
    settings('diameter',8)
    assert abs(sample('E1')[0]/first-4)<.001
    settings('field',80)
    assert sample('E1')[1]<frac
    click('[data-align-axis=x]');sample('E1')
    click('#epdNormal');settle()
    assert p.get_attribute('#sightPlane','data-aligned')=='true'
    click('[data-mark=mp]');assert sample('E1')[0]==0
    click('[data-mark=pp]');assert sample('E1')[0]==0
    click('[data-mark=euv]');click('[data-epd=E2]');sample('E2')
    p.locator('#epdTrace').press('ArrowRight');sample('E2')
    click('[data-probe=P2]');assert not p.is_visible('#epdInfo')
    click('[data-probe=E3]');sample('E3')
    click('[data-epd=E3]');same(before,pose())
    for layout,n in [('asml',6),('schupp',4),('cymer',4)]:
        p.select_option('#liveLayout',layout)
        settle()
        assert not p.is_visible('#epdInfo')
        scope=p.locator('#epdscope').bounding_box()
        for j in range(1,n+1):
            key='E'+str(j)
            bb=p.locator('[data-epd='+key+']').bounding_box()
            assert abs(bb['y']+bb['height']/2-scope['y']-(scope['height']-17)*(j+.5)/(n+1))<1.1,bb
            click('[data-epd='+key+']')
            sample(key)
            assert p.get_attribute('#sightPlane','data-aligned')=='true'
    p.keyboard.press('Escape');same(before,pose())
    click('#fuViews button:first-child');before=pose()
    click('[data-probe=E2]');sample('E2');click('[data-probe=E2]');same(before,pose())
    print(mode,'EPD integrations, 14 ports, shot clock, cone, field, overlay and restore OK',flush=True)
    p.close()
Path('scratch').mkdir(exist_ok=True)
with sync_playwright() as pm:
    for engine,flags in [('canvas2d',['--disable-webgl']),('webgl2',['--enable-unsafe-swiftshader','--use-angle=swiftshader'])]:
        if len(sys.argv)>1 and engine!=sys.argv[1]:continue
        browser=pm.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=flags)
        run(browser,engine);browser.close()
