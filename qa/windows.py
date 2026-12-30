"""Exercise independent windows on a private origin with all requests intercepted."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,sys,json
html=Path('preview/EUV-Lab-Metrology.html').read_bytes()
Path('scratch').mkdir(exist_ok=True)

def run(browser,engine):
    errors=[]
    p=browser.new_page(viewport={'width':1440,'height':900},accept_downloads=True)
    p.set_default_timeout(14000)
    p.on('pageerror',lambda e:errors.append(e.stack))
    def deliver(route):
        if route.request.url=='https://lab.invalid/':
            route.fulfill(body=html,content_type='text/html; charset=utf-8')
        else:
            errors.append(route.request.url)
            route.abort()
    p.route('**/*',deliver)
    p.goto('https://lab.invalid/')
    click=p.click
    p.wait_for_selector('#epdscope')
    assert p.get_attribute('#space','data-renderer')==engine
    def sync():
        p.evaluate('()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))')
        assert not errors,errors
        readings=p.eval_on_selector_all('#timeDeck,#livePower,#epdscope,#timeImages canvas,#pcams canvas,.measureWin,.winBody canvas',
            'els=>els.map(e=>Number(e.dataset.ns??e.dataset.time))')
        assert len(readings)>=7 and len(set(readings))==1,readings
        if p.is_visible('#winEPDmiWave'):
            # Sample both charts in a single animation frame, including during playback.
            vals,main=p.eval_on_selector_all('#winEPDmiLanes .miLane .miNums span:first-child',
                "e=>[e.map(c=>Number(c.textContent)),document.querySelector('#epdscope').dataset.values.split(',').map(Number)]")
            assert len(vals)==len(main) and all(abs(a-b)<.0051 for a,b in zip(vals,main)),(vals,main)
        return readings[0]
    def snap(key):
        if engine=='canvas2d':
            p.mouse.move(2,1)
            p.screenshot(path='scratch/windows-'+key+'.png')
    def box(s):
        return p.locator(s).bounding_box()
    def drag(s,dx,dy,rel=(.5,.5),target=None,cancel=False):
        r=box(s);x,y=r['x']+r['width']*rel[0],r['y']+r['height']*rel[1]
        p.mouse.move(x,y);p.mouse.down()
        p.mouse.move(*(target or (x+dx,y+dy)),steps=5)
        if cancel:p.keyboard.press('Escape')
        p.mouse.up()
    def shape():
        return p.eval_on_selector_all('.measureWin',"""els=>Object.fromEntries(els.map(el=>{
          const b=el.getBoundingClientRect()
          return [el.dataset.window,[el.dataset.place,b.left,b.top,b.width,b.height]]
        }))""")
    def layoutOK():
        sync()
        result=p.evaluate("""()=>{
         const els=[...document.querySelectorAll('.measureWin,.scene,#guide,main>aside')]
         const overlap=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1
         const boxes=els.map(el=>el.getBoundingClientRect())
         const bad=[]
         els.forEach((el,i)=>{
           const b=boxes[i]
           if(b.left<-.5||b.right>innerWidth+.5||b.top<0||b.bottom>innerHeight+.5)bad.push(el.className+' offscreen')
           for(let j=0;j<i;j++)if(overlap(b,boxes[j]))bad.push([i,j])
         })
         const tools=[...document.querySelectorAll('.winBar,.winMove,.winBody,.winBody .miTools,.winBody .miLane,.winBody .miCaption,.winBody .miStatus,#meterTitle,#timeTicks,#shotActions')]
         return bad.concat(tools.filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+1).map(el=>el.className||el.id))
        }""")
        assert not result,result
    def anchor(k,side):
        click(k+' [data-action=place]')
        click(k+' [data-where='+side+']')
        sync()
        assert p.get_attribute(k,'data-place')==side,shape()
    def layout():
        if not p.is_visible('#layoutMenu'):click('#layoutToggle')
    def preset(kind):
        layout();click('[data-preset='+kind+']')
        sync()
    sc='[data-window=SCAM]';pc='[data-window=PCAM]';ep='[data-window=EPD]'
    t=sync()
    click('.miniPop[data-w-open=SCAM]')
    assert p.is_visible(sc) and not p.is_visible('dialog')
    assert sync()==t
    before=box(sc)
    drag(sc+' .winMove',-140,45);sync()
    moved=box(sc)
    assert moved['x']==before['x']-140 and moved['y']==before['y']+45,(before,moved)
    drag(sc+' [data-edge=se]',42,28);sync()
    bigger=box(sc)
    assert bigger['width']==moved['width']+42 and bigger['height']==moved['height']+28,(bigger,moved)
    drag(sc+' .winMove',50,35,cancel=True);sync();assert box(sc)==bigger
    click(sc+' [data-action=grow]');assert box(sc)['width']>bigger['width']
    click(sc+' [data-action=grow]');assert box(sc)==bigger
    p.press(sc+' .winMove','ArrowLeft');assert box(sc)['x']==bigger['x']-12
    p.press(sc+' .winMove','Shift+ArrowDown');assert box(sc)['height']==bigger['height']+12
    drag(sc+' .winMove',0,0,target=(15,230));layoutOK()
    assert p.get_attribute(sc,'data-place')=='left'
    b=box(sc);drag(sc+' [data-edge=e]',42,0);layoutOK();assert box(sc)['width']>b['width']
    p.dblclick(sc+' .winMove');sync()
    assert p.get_attribute(sc,'data-place')=='float'
    anchor(sc,'right');layoutOK()
    click('#winQuick [data-w-open=PCAM]');anchor(pc,'bottom')
    click('#winQuick [data-w-open=EPD]');anchor(ep,'bottom');layoutOK()
    assert len(shape())==3
    before=shape()
    drag(pc+' [data-edge=e]',48,0);layoutOK()
    after=shape()
    assert after['PCAM'][3]>before['PCAM'][3] and after['EPD'][3]<before['EPD'][3]
    drag(pc+' [data-edge=n]',0,-20);layoutOK()
    assert shape()['PCAM'][4]>after['PCAM'][4]
    drag(ep+' .winMove',0,0,target=(95,879));layoutOK()
    assert box(ep)['x']<box(pc)['x']
    click('[data-mark=mp]');assert sync()==2000
    assert '尚未发光' in p.inner_text(pc+' .miFrame output')
    click('[data-mark=euv]');assert sync()==t
    click(sc+' [data-img=S1]');click(sc+' [data-zoom="2"]')
    assert p.locator(sc+' .miCamera:visible').count()==1
    assert p.locator(pc+' .miCamera:visible').count()==2
    if p.is_visible(pc+' [data-action=prefs]'):click(pc+' [data-action=prefs]')
    p.select_option('#winPCAMmiPcBand','euv');assert p.input_value('#pcBand')=='euv'
    p.select_option('#winEPDmiLayout','asml');sync()
    assert p.locator(ep+' .miLane').count()==7
    click(ep+' [data-signal=E5]');assert p.get_attribute('[data-epd=E5]','aria-pressed')=='true'
    click('#winEPDmiSpan');click('#winEPDmiRef')
    drag('#winEPDmiWave',17,0);assert sync()!=t
    assert p.get_attribute('#winEPDmiRef','aria-pressed')=='true'
    # Changing pointing replaces the source profile and invalidates a pinned comparison.
    base=p.get_attribute('#epdscope','data-values')
    p.fill('#n-x','80');p.press('#n-x','Enter');a=sync()
    assert p.get_attribute('#epdscope','data-values')!=base
    assert p.get_attribute('#winEPDmiRef','aria-pressed')=='false'
    assert p.get_attribute('#winEPDmiSpan','aria-pressed')=='true'
    click(ep+' [data-plot=values]');sync()
    assert p.locator('#winEPDmiTable tr[data-bin]').count()==384
    click('#winEPDmiTable [data-bin="120"] button');assert sync()!=a
    p.keyboard.press('ArrowDown');sync();assert p.get_attribute('#winEPDmiTable tr.atBin','data-bin')=='121'
    click(ep+' [data-plot=wave]');click('#winEPDmiSpan')
    click('[data-mark=euv]');sync()
    # Modeless operation, scene, controls and clock all remain active.
    angle=p.get_attribute('#axisDock','data-direction')
    drag('#space',40,25,rel=(.42,.55));sync()
    assert p.get_attribute('#axisDock','data-direction')!=angle
    drag('#timeRail',-70,0,rel=(.80,.55));ts=sync()
    click('#timePlay');p.wait_for_timeout(400);sync()
    assert p.get_attribute('#timePlay','aria-pressed')=='true'
    click('#timePlay');assert sync()!=ts
    click('[data-mark=euv]');sync()
    pos=shape();initial=p.input_value('#n-x')
    layout();p.fill('#layoutName','三路测试');click('#saveLayout button')
    assert p.locator('.wmRecall').count()==1
    with p.expect_download() as export:click('#winExport')
    data=export.value.path().read_bytes()
    assert len(json.loads(data)['windows'])==3
    click('#clearWindows');assert not shape()
    layout();click('.wmRecall');layoutOK()
    assert shape()==pos and p.input_value('#n-x')==initial,(pos,shape())
    assert p.get_attribute(sc+' [data-zoom="2"]','aria-pressed')=='true'
    p.reload();p.wait_for_selector(sc);layoutOK()
    assert shape()==pos and p.input_value('#n-x')=='30',(pos,shape())
    # Reject bad files without losing the active layout.
    layout();p.set_input_files('#layoutFile',{'name':'bad.json','mimeType':'application/json','buffer':b'{"version":1,"windows":[{"kind":"evil"}]}'})
    p.wait_for_function("document.querySelector('#layoutStatus').textContent.includes('保留')")
    assert shape()==pos
    click('#clearWindows')
    layout();p.set_input_files('#layoutFile',{'name':'layout.json','mimeType':'application/json','buffer':data})
    p.wait_for_selector(sc);layoutOK();assert shape()==pos
    click('.wmDelete');click('.wmDelete');assert not p.locator('.wmRecall').count()
    preset('row')
    p.select_option('#winEPDmiLayout','asml')
    for w,h in [(1280,720),(1366,768),(1920,1080),(1440,900)]:
        p.set_viewport_size({'width':w,'height':h});p.wait_for_timeout(180);layoutOK()
        checks=shape()
        click('[data-mark=rp]');assert sync()==1840
        click('[data-mark=euv]');sync()
        assert checks==shape()
    snap('row')
    # Linked 3D uses the only main camera, keeps the sensor's own projection,
    # and is a temporary split, not a replacement for the saved workspace.
    before=shape()
    click(pc+' [data-action=pair]');p.wait_for_selector(pc+'.linked3D')
    layoutOK()
    assert p.locator('.measureWin:visible').count()==p.locator('#space:visible').count()==1
    click(pc+' [data-img=P2]');click(pc+' [data-zoom="2"]')
    click('[data-align-axis=y]');sync()
    reading=p.inner_text(pc+' .miPair .miCamera:visible .miStats')
    angle=p.get_attribute('#axisDock','data-direction')
    drag('#space',42,33,rel=(.46,.53));sync()
    assert p.get_attribute('#axisDock','data-direction')!=angle
    scale=float(p.get_attribute('#fuScene','data-pixels-per-um'))
    click('#plus');sync()
    assert float(p.get_attribute('#fuScene','data-pixels-per-um'))>scale
    assert p.inner_text(pc+' .miPair .miCamera:visible .miStats')==reading
    split=box(pc)
    drag(pc+' [data-edge=w]',36,0);layoutOK()
    assert box(pc)['width']==split['width']-36
    click('[data-mark=mp]');assert sync()==2000
    click('[data-mark=euv]');sync()
    snap('3d')
    click('#winQuick [data-w-open=SCAM]');layoutOK()
    assert p.get_attribute('#winQuick [data-w-open=PCAM]','aria-pressed')=='false'
    click(sc+' [data-aim=S1]');sync()
    assert p.get_attribute('#sightPlane','data-id')=='S1'
    click('#leavePlane')
    click('#winQuick [data-w-open=EPD]');layoutOK()
    assert p.locator('.linked3D').count()==1
    click(ep+' [data-signal=E4]');click('#winEPDmiSee');sync()
    assert p.inner_text('#epdName')=='EPD E4'
    click('#leavePlane')
    click(ep+' [data-action=pair]');layoutOK()
    assert shape()==before
    click(pc+' [data-action=grow]')
    click(pc+' [data-action=inspect]')
    assert p.get_attribute('#miPanel [data-zoom="2"]','aria-pressed')=='true'
    click('#close');sync()
    click(pc+' [data-action=grow]');layoutOK()
    click(ep+' [data-signal=E4]');click('#winEPDmiSee');sync()
    assert p.inner_text('#epdName')=='EPD E4'
    click('#leavePlane')
    click(sc+' [data-aim=S2]');sync()
    assert p.get_attribute('#sightPlane','data-id')=='S2'
    click('#leavePlane')
    preset('mix');layoutOK();snap('mix')
    anchor(ep,'float');sync()
    click(ep+' [data-action=grow]');sync();snap('floating')
    click(ep+' [data-action=grow]')
    click(ep+' [data-action=close]');assert len(shape())==2
    click('#winHide');sync()
    assert not shape() and p.is_visible('#epdscope')
    click('#timeLarge');assert p.is_visible('#inspector')
    click('#close');sync()
    # Also cover a round trip from a maximized, previously modal card.
    click('#pcBig');click('#miMax')
    click('#miPanel [data-img=P2]');click('#miPanel [data-zoom="2"]')
    click('#mi3D');p.wait_for_selector('.linked3D')
    assert p.get_attribute(pc+' [data-zoom="2"]','aria-pressed')=='true'
    assert p.get_attribute(pc+' [data-img=P2]','aria-pressed')=='true'
    for w,h in [(1280,720),(1366,768),(1920,1080),(1440,900)]:
        p.set_viewport_size({'width':w,'height':h});p.wait_for_timeout(120);layoutOK()
        click(pc+' [data-aim=P2]');sync();click('#leavePlane')
    click('[data-align-axis=z]');sync()
    angle=p.get_attribute('#axisDock','data-direction')
    p.fill('#n-x','60');p.press('#n-x','Enter');sync()
    drag('#timeRail',-28,0,rel=(.95,.5));at=sync()
    click('.linked3D [data-action=pair]');p.wait_for_selector('dialog.miFull[open]')
    assert p.get_attribute('#miPanel [data-zoom="2"]','aria-pressed')=='true'
    assert p.get_attribute('#miPanel [data-img=P2]','aria-pressed')=='true'
    assert abs(float(p.input_value('#miTime'))-at)<.0001
    click('#close');sync()
    assert not shape() and p.input_value('#n-x')=='60'
    assert p.get_attribute('#axisDock','data-direction')==angle
    click('#home');sync()
    click('.miniPop[data-w-open=EPD]');sync()
    p.fill('#n-x','100');p.press('#n-x','Enter');sync()
    click('#liveFocus');sync();assert p.is_visible('#timeRail')
    print(engine,'modal-free measurements, resizing, docking, presets, storage, file import, camera, waveform and live simulation OK',flush=True)
    p.close()

with sync_playwright() as pm:
    for engine,flags in [('canvas2d',['--disable-webgl']),('webgl2',['--enable-unsafe-swiftshader','--use-angle=swiftshader'])]:
        if len(sys.argv)>1 and engine!=sys.argv[1]:continue
        browser=pm.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=flags)
        run(browser,engine);browser.close()
