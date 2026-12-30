"""Offline test of the shared inspector and related secondary panels."""
import csv, os, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

def run(b,engine):
    p=b.new_page(offline=True,viewport={'width':1280,'height':720},accept_downloads=True)
    errors=[]
    p.on('pageerror',lambda e:errors.append(e.stack))
    p.on('request',lambda q:errors.append(q.url) if q.url.startswith('http') else None)
    p.set_default_timeout(10000)
    p.set_content(Path('preview/EUV-Lab-Metrology.html').read_text())
    p.wait_for_selector('#epdscope')
    assert p.get_attribute('#space','data-renderer')==engine
    click=p.click
    def verify():
        p.evaluate("()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))")
        assert not errors, errors
        overflow=p.evaluate("""()=>[...document.querySelectorAll('dialog[open],#miTimes,.miTools,#miNav,.miStats,.miStatus,.snapHead,.timeHeader,.metersLabel,#mtGrid')].filter(el=>el.clientWidth&&
            (el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1)).map(el=>[el.id,el.className,el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight])""")
        assert not overflow,overflow
    def synced():
        verify()
        times=p.eval_on_selector_all('#timeDeck,#epdscope,#timeImages canvas,#pcams canvas,#livePower,.miFrame canvas','els=>els.map(e=>Number(e.dataset.time??e.dataset.ns))')
        assert len(times)>=7 and len(set(times))==1,times
        if p.is_visible('#miTime'):assert abs(float(p.input_value('#miTime'))-times[0])<.000051
        return times[0]
    def download(button):
        with p.expect_download() as dl:click(button)
        return list(csv.reader(dl.value.path().read_text(encoding='utf-8-sig').splitlines()))
    def screenshot(name):
        if engine=='canvas2d':
            p.mouse.move(1,1)
            p.screenshot(path='scratch/inspector-'+name+'.png')
    def track():
        p.evaluate("""()=>{
         window.framesSeen=new Set()
         function check(){
          const nodes=[...document.querySelectorAll('#miMax,#close,#miPrev,#miNext,#miRail,#miMarks,#miNav [data-mi]')]
          window.framesSeen.add(JSON.stringify(nodes.map(x=>{let b=x.getBoundingClientRect();return [b.x,b.y,b.width,b.height]})))
          window.tick=requestAnimationFrame(check)
         }
         check()
        }""")
    def stable():
        positions=p.evaluate("()=>{cancelAnimationFrame(window.tick);return Array.from(window.framesSeen)}")
        assert len(positions)==1,positions[:2]
    def drag(el):
        r=p.locator(el).bounding_box()
        p.mouse.move(r['x']+r['width']*.44,r['y']+r['height']*.48)
        p.mouse.down()
        p.mouse.move(r['x']+r['width']*.62,r['y']+r['height']*.48,steps=4)
        p.mouse.up()
    start=synced()
    click('#epdBig')
    assert synced()==start
    assert p.locator('.miLane').count()==5
    track()
    click('[data-mi=SCAM]');click('[data-event=mp]')
    assert synced()==2000 and '560 nm' in p.inner_text('#miQuality')
    click('[data-img=S1]');click('[data-zoom="4"]')
    assert p.locator('.miCamera:visible').count()==1
    cam='[data-camera=S1] canvas'
    p.hover(cam);read=p.inner_text('#miRead');drag(cam);p.hover(cam)
    assert 'S1' in read and p.inner_text('#miRead')!=read
    p.press(cam,'ArrowLeft')
    click('[data-mi=PCAM]')
    assert '双机共用色标' in p.inner_text('#miQuality')
    assert '尚未发光' in p.inner_text('[data-camera=P1] output')
    click('[data-event=rp]');assert synced()==1840
    click('[data-event=euv]');assert synced()==start
    assert not p.is_visible('[data-camera=P1] output')
    click('[data-mi=SCAM]')
    assert p.get_attribute('[data-zoom="4"]','aria-pressed')=='true'
    assert '残锡未知' in p.inner_text('#miQuality')
    click('#miOrigin');click('[data-img=pair]');click('[data-event=mp]')
    click('[data-switch=timeWide]')
    assert p.is_checked('#timeWide')==p.is_checked('[data-switch=timeWide]')
    click('[data-switch=timeWide]')
    click('[data-mi=EPD]');assert p.is_disabled('#miRef')
    click('[data-event=euv]')
    top=p.locator('#epdscope').bounding_box()
    p.select_option('#miLayout','asml')
    assert p.input_value('#liveLayout')=='asml'
    assert synced()==start and p.locator('.miLane').count()==7
    assert p.locator('#epdscope').bounding_box()==top
    stable()
    click('[data-signal=E3]');click('#miRef');click('#miSpan')
    assert float(p.locator('.miLane .miNums span:last-child').first.inner_text())==0
    click('#miNext');assert synced()==start+1
    assert p.inner_text('#miLast')=='Δ 参考'
    drag('#miWave')
    t=synced();assert start+1.1<t<start+1.3,t
    p.press('#miWave','ArrowRight')
    assert abs(synced()-t-.203125)<1e-7
    click('[data-plot=values]');verify()
    assert p.locator('#miTable tbody tr').count()==384
    click('tr[data-bin="132"] button')
    ns=synced()
    assert p.get_attribute('tr.atBin','data-bin')=='132'
    p.keyboard.press('ArrowDown')
    assert p.get_attribute('tr.atBin','data-bin')=='133'
    p.keyboard.press('ArrowUp');assert synced()==ns
    p.keyboard.press('Tab');assert p.evaluate("document.activeElement.id")=='miSee'
    full=download('#miExport')
    assert len(full)==385 and len(full[0])==9 and float(full[133][0])==ns
    assert abs(float(full[133][2])-float(p.get_attribute('#livePower','data-kw')))<1e-9
    click('[data-plot=wave]');click('#miSpan');click('#miRef')
    click('#miMax');verify()
    assert p.locator('dialog[open]').bounding_box()['width']==1280
    click('#miMax');verify()
    p.fill('#miTime','30000');p.press('#miTime','Enter')
    assert p.eval_on_selector('#miTime','el=>!el.validity.valid')
    p.fill('#miTime','2020');p.press('#miTime','Enter')
    assert synced()==2020
    p.press('#miRail','ArrowRight');assert synced()==2021
    click('#miSee');verify()
    assert p.inner_text('#epdName')=='EPD E3' and synced()==2021
    click('#leavePlane')
    for w,h in [(1920,1080),(1366,768),(1440,900)]:
        p.set_viewport_size({'width':w,'height':h})
        click('#pcBig');verify();track()
        click('[data-event=euv]');verify()
        for key in ['SCAM','EPD','PCAM']:
            click('[data-mi='+key+']');verify()
        stable()
        if w==1440:
            screenshot('camera')
            p.select_option('#miPcBand','euv')
            assert p.input_value('#pcBand')=='euv'
            data=download('#miImageCSV')
            assert len(data)==9 and {r[2] for r in data[1:]}=={'P1','P2'}
            assert all(float(r[0])==start and r[3]=='euv' for r in data[1:])
            click('[data-mi=EPD]');click('[data-signal=E4]');verify()
            screenshot('epd')
        p.keyboard.press('Escape');verify()
        assert p.evaluate('document.activeElement.id')=='pcBig'
    click('#timeLarge');click('[data-aim=S2]');verify()
    assert p.is_visible('#observer') and synced()==start
    click('#leavePlane')
    click('#livePower');verify();assert p.is_visible('#miWave')
    click('#close')
    p.set_viewport_size({'width':1280,'height':720})
    click('#gateOpen');click('#gatePreset');p.keyboard.press('Escape')
    click('#epdBig');verify()
    assert float(p.get_attribute('#miWave','data-time'))==2021
    p.press('#miWave','ArrowRight');verify()
    assert float(p.get_attribute('#miWave','data-time'))>2021 and float(p.input_value('#miTime'))==round(start,4)
    click('[data-mi=PCAM]')
    assert all(float(row[0])==2021 for row in download('#miImageCSV')[1:])
    click('#close');click('#gateOpen');click('#gateReset');p.keyboard.press('Escape');verify()
    click('#analysisToggle');click('#report');verify()
    hdr=p.locator('.tabrow').bounding_box()
    p.eval_on_selector('#content','el=>el.scrollTop=el.scrollHeight')
    for tab in [3,1,2,0]:
        click(f'[data-freport="{tab}"]');verify()
        assert p.locator('.tabrow').bounding_box()==hdr
        assert p.eval_on_selector('#content','el=>el.scrollTop')==0
    click('[data-freport="2"]');verify()
    track_limit=p.input_value('#fuZ')
    assert float(track_limit)<0
    drag('#scanExplore svg')
    assert p.input_value('#fuZ')==track_limit
    rail='.scanScrub input'
    p.press(rail,'Home');assert p.input_value(rail)=='0'
    click('#scanNext');assert p.input_value(rail)=='1'
    p.click(rail)
    p.eval_on_selector(rail,"el=>{el.value=40;el.dispatchEvent(new Event('input'))}")
    assert p.input_value('#fuZ')==track_limit
    scan=download('#saveFocus')
    assert len(scan)==82
    assert abs(float(scan[41][1]))<1e-10
    predicted=float(scan[41][scan[0].index('IF_W')])
    assert abs(float(p.inner_text('.scanRead div:last-child b'))-predicted)<.005
    verify();screenshot('scan')
    click('#scanExplore [data-jumpz]');verify()
    assert abs(float(p.input_value('#fuZ')))<1e-4
    click('#analysisToggle');click('#report');verify()
    assert f'{predicted:.2f} W' in p.inner_text('.nsTable')
    click('#close')
    click('#layoutToggle');click('#metrology');verify()
    click('#mtPair');verify()
    assert p.locator('#mtDual .ds-camera:visible').count()==2
    click('#mtPair');click('[data-channel=EPD]');p.select_option('#mtLayout','asml');verify()
    click('#mtSource summary');verify();click('#mtSource summary')
    click('#close');click('#layoutToggle');click('#diagnose');verify()
    assert p.locator('.snapGrid canvas:visible').count()==4
    click('.snapGrid [data-s="3"]');verify()
    assert p.locator('.snapSingle canvas:visible').count()==1
    click('.snapSingle button');verify();click('#meterJump');verify()
    assert p.is_visible('#meters')
    click('#close');click('#details');verify()
    search='.metricSearch [type=search]'
    p.fill(search,'if')
    names=p.locator('.metricRows tbody tr:visible td:first-child').all_inner_texts()
    assert names and all('if' in name.lower() for name in names)
    click('.metricSearch [type=checkbox]')
    assert p.eval_on_selector_all('.metricRows tbody tr:visible','els=>els.every(el=>el.cells[1].textContent!==el.cells[2].textContent)')
    p.fill(search,'no such measurement');assert p.is_visible('.metricRows p')
    click('.metricSearch button');assert p.locator('.metricRows tbody tr:visible').count()>100
    click('#close');verify()
    print(engine,'inspector / time / images / waveform / CSV / secondary panels OK',flush=True)
    p.close()

Path('scratch').mkdir(exist_ok=True)
with sync_playwright() as pm:
    for engine,flags in [('canvas2d',['--disable-webgl']),('webgl2',['--enable-unsafe-swiftshader','--use-angle=swiftshader'])]:
        if len(sys.argv)>1 and engine!=sys.argv[1]:continue
        browser=pm.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=flags)
        run(browser,engine);browser.close()
