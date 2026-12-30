"""Independent cameras, time-coherence, sensor geometry and layout portability."""
import json, os, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
html=Path('preview/EUV-Lab-Metrology.html').read_bytes()
Path('scratch').mkdir(exist_ok=True)
def run(b,engine):
    p=b.new_page(viewport={'width':1440,'height':900},accept_downloads=True)
    errors=[]
    p.set_default_timeout(15000)
    p.on('pageerror',lambda e:errors.append(e.stack))
    def deliver(route):
        if route.request.url=='https://lab.invalid/':
            route.fulfill(body=html,content_type='text/html; charset=utf-8')
        else:
            errors.append(route.request.url)
            route.abort()
    p.route('**/*',deliver)
    p.goto('https://lab.invalid/')
    p.wait_for_selector('#epdscope')
    click=p.click
    def sync():
        p.evaluate('()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))')
        assert not errors,errors
        data=p.evaluate("""()=>[...document.querySelectorAll('#timeDeck,#livePower,#epdscope,.measureWin:not([hidden]),.measureWin:not([hidden]) canvas[data-time]')].map(e=>Number(e.dataset.ns??e.dataset.time))""")
        assert len(set(data))==1,data
        return data[0]
    def check():
        sync()
        result=p.evaluate("""()=>{
          const bad=[]
          for(const el of document.querySelectorAll('.camBar,.winBar,.winBody,.winMove,#meterTitle,#shotActions,.camTools,.camOptions')){
            if(el.clientWidth&&el.scrollWidth>el.clientWidth+1)bad.push([el.id,el.className,el.scrollWidth,el.clientWidth])
          }
          const occupied=[]
          for(const el of document.querySelectorAll('#guide,main>aside,.measureWin:not([hidden]):not([data-place=float])')){
            const r=el.getBoundingClientRect()
            if(r.left<-.5||r.top<0||r.bottom>innerHeight+.5||r.right>innerWidth+.5)bad.push(el.outerHTML.slice(0,70))
            if(occupied.some(b=>Math.min(b.right,r.right)>Math.max(b.left,r.left)+1&&Math.min(b.bottom,r.bottom)>Math.max(b.top,r.top)+1))bad.push(el.dataset.window||el.id)
            occupied.push(r)
          }
          return bad
        }""")
        assert not result,result
    def snap(name):
        p.mouse.move(2,2);p.screenshot(path='scratch/views-'+name+'-'+engine+'.png')
    def drag(s,dx=0,dy=0,rel=(.5,.5),to=None):
        box=p.locator(s).bounding_box()
        x=box['x']+box['width']*rel[0];y=box['y']+box['height']*rel[1]
        p.mouse.move(x,y);p.mouse.down();p.mouse.move(*(to or (x+dx,y+dy)),steps=4);p.mouse.up()
    def pane(i):return '[data-window=V'+str(i)+']'
    def lens(i):return pane(i)+' canvas'
    def button(i,k):return pane(i)+' [data-cam='+k+']'
    def cam(i):return p.locator(lens(i)).evaluate('e=>({...e.dataset})')
    def pose(i):
        data=cam(i)
        return {k:data[k] for k in ['port','mag','axis','direction','right','up','tracking','pivot']}
    def size(i):return p.locator(pane(i)).bounding_box()
    def menu():
        if not p.is_visible('#layoutMenu'):click('#layoutToggle')
    def aim(i,mode):
        p.select_option(pane(i)+' .camBar select',mode);sync()
    def dock(i,where):
        click(pane(i)+' [data-action=place]');click(pane(i)+' [data-where='+where+']');sync()
        assert p.get_attribute(pane(i),'data-place')==where
    def colors(i):
        return p.locator(lens(i)).evaluate("""c=>{const a=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let n=0,s=0
          for(let i=0;i<a.length;i+=16){if(a[i+3]>18)n++;s+=a[i+3]*(i%67)}
          return [n,s]}""")
    click('[data-mark=mp]');t=sync()
    menu();click('#triad');check()
    assert p.locator('.viewWin:visible').count()==3 and not p.is_visible('#space')
    assert sync()==t and t==2000
    assert [cam(i)['port'] for i in (1,2,3)]==['free','S1','S2']
    assert all(cam(i)['renderer']==engine for i in (1,2,3))
    assert cam(2)['direction']=='0,-1,0' and cam(2)['right']=='0,0,1'
    assert cam(3)['direction']=='0,0.5,0.866025404'
    assert cam(2)['up']==cam(3)['up']=='-1,0,0'
    assert len({colors(i)[1] for i in (1,2,3)})==3
    for i in (2,3):
        data=cam(i)
        x,y,u,v,_,_,a,d=map(float,data['corners'].split(','))
        w,h=map(float,data['span'].split(','))
        assert abs(y-v)+abs(a-x)<.003 and abs((u-x)/w-(d-y)/h)<.0001
        assert abs((u-x)/w-float(data['pixelsPerUm']))<.0001
    snap('triad')
    others=[pose(2),pose(3)]
    initial=pose(1);drag(lens(1),50,34);sync()
    assert pose(1)['direction']!=initial['direction']
    assert [pose(2),pose(3)]==others
    click(button(1,'x'));click(button(1,'plus'));sync()
    assert cam(1)['direction']=='1,0,0'
    before=pose(1)
    drag(lens(2),22,-15);sync()
    assert pose(2)['direction']==others[0]['direction'] and pose(2)['pivot']!=others[0]['pivot']
    p.hover(lens(2));p.mouse.wheel(0,-140);p.wait_for_timeout(180);sync()
    assert float(cam(2)['mag'])>1 and pose(1)==before and pose(3)==others[1]
    click(button(1,'settings'));p.select_option(pane(1)+' select[data-axis]','z')
    click(button(1,'settings'));drag(lens(1),45,-18);sync()
    assert cam(1)['axis']=='z'
    aim(3,'P1');assert cam(3)['span']=='600,390'
    aim(3,'free');d=cam(3)['direction'];drag(lens(3),25,14);sync()
    assert cam(3)['direction']!=d
    aim(3,'S2');click(button(3,'light'));sync()
    assert cam(3)['rays']=='0,0' and cam(2)['rays'].startswith('1')
    click(button(3,'light'))
    print(engine,'independent rotation, pan, sensor axes, scale, camera switch and layer masks OK',flush=True)
    split=size(1);drag(pane(1)+' [data-edge=e]',-45,0);check()
    assert size(1)['width']==split['width']-45
    b2=size(2);drag(pane(2)+' [data-edge=s]',0,27);check()
    assert size(2)['height']==b2['height']+27
    remember=[pose(i) for i in (1,2,3)]
    rects=[size(i) for i in (1,2,3)]
    click('#winMain');assert p.is_visible('#space')
    click('[data-align-axis=y]');click('#plus');sync()
    main=p.get_attribute('#axisDock','data-direction')
    click('#winMain');check()
    assert [pose(i) for i in (1,2,3)]==remember
    menu();p.fill('#layoutName','三个独立机位');click('#saveLayout button')
    with p.expect_download() as dl:click('#winExport')
    data=dl.value.path().read_bytes()
    exported=json.loads(data)
    assert exported['version']==2 and len(exported['windows'])==3 and 'main' in exported
    assert 'ns' not in exported and 'parameters' not in exported
    p.reload();p.wait_for_selector(lens(3));check()
    click('[data-mark=mp]');sync()
    assert [pose(i) for i in (1,2,3)]==remember,([pose(i) for i in (1,2,3)],remember)
    assert [size(i) for i in (1,2,3)]==rects
    assert p.input_value(pane(1)+' select[data-axis]')=='z'
    click('#winMain');sync();assert p.get_attribute('#axisDock','data-direction')==main
    click('#winMain');click(button(1,'reset'));sync()
    assert pose(1)!=remember[0]
    menu();click('.wmRecall');check()
    assert [pose(i) for i in (1,2,3)]==remember
    print(engine,'split, automatic and named persistence, main camera OK',flush=True)
    drag(pane(2)+' .winMove',-165,100);sync()
    assert p.get_attribute(pane(2),'data-place')=='float'
    before=size(2)
    drag(pane(2)+' [data-edge=se]',-36,26);sync()
    assert size(2)['width']<before['width']
    drag(pane(2)+' .winMove',to=(14,290));check()
    assert p.get_attribute(pane(2),'data-place')=='left'
    dock(2,'stage');check()
    click(button(1,'settings'));click(button(1,'duplicate'));sync()
    assert pose(4)==pose(1)
    click(button(4,'reset'));sync();assert pose(4)!=pose(1)
    dock(4,'stage');check()
    click(pane(4)+' [data-action=close]');sync()
    menu();click('#clearWindows')
    menu();p.set_input_files('#layoutFile',{'name':'good.json','mimeType':'application/json','buffer':data})
    p.wait_for_selector(lens(2));check()
    assert [pose(i) for i in (1,2,3)]==remember
    exported['windows'][0]['view']['up']=exported['windows'][0]['view']['dir']
    p.set_input_files('#layoutFile',{'name':'bad.json','mimeType':'application/json','buffer':json.dumps(exported).encode()})
    p.wait_for_function("document.querySelector('#layoutStatus').textContent.includes('保留')")
    assert [pose(i) for i in (1,2,3)]==remember
    click('#layoutToggle')
    click('#winArrange');check()
    assert p.locator('.measureWin:visible').count()==6
    for w,h in [(1280,720),(1366,768),(1920,1080),(1440,900)]:
        p.set_viewport_size({'width':w,'height':h});p.wait_for_timeout(170);check()
        click('[data-mark=rp]');assert sync()==1840
        click('[data-mark=euv]');sync()
    before=[colors(i)[1] for i in (1,2,3)]
    rays=cam(1)['beam']
    p.fill('#n-x','85');p.press('#n-x','Enter');sync()
    assert all(cam(i)['beam']!=rays for i in (1,2,3))
    assert all(colors(i)[1]!=before[i-1] for i in (1,2,3))
    snap('six')
    drag('#timeRail',-90,0,rel=(.94,.5));at=sync()
    click('#timePlay');p.wait_for_timeout(360);sync();click('#timePlay');assert sync()!=at
    at=sync();menu();click('.wmRecall');check()
    assert sync()==at and p.input_value('#n-x')=='85'
    assert [pose(i)['direction'] for i in (1,2,3)]==[v['direction'] for v in remember]
    click('#winHide');sync()
    click('#popScene');sync()
    assert p.get_attribute(pane(1),'data-place')=='float'
    dock(1,'right');check()
    initial=pose(1);drag('#space',23,15);sync();assert pose(1)==initial
    click('#winHide');click('#pcBig');click('#mi3D');p.wait_for_selector('.linked3D')
    click('#popScene');check()
    assert p.get_attribute(pane(1),'data-place')=='stage'
    assert p.get_attribute('[data-window=PCAM]','data-place')=='right'
    click('#winHide')
    menu();click('[data-add-view=S1]');sync()
    dock(1,'bottom');check();assert cam(1)['port']=='S1'
    menu();click('[data-add-view=S2]');sync()
    dock(2,'bottom');check();assert cam(2)['port']=='S2'
    click('[data-mark=mp]');sync()
    # Confirm the two independent locked views use the same physical
    # corners, orientation and origin as the main observer.
    for i in [1,2]:
        click('[data-probe=S'+str(i)+']');sync()
        assert p.get_attribute('#sightPlane','data-span')==cam(i)['span']
        assert p.get_attribute('#sightPlane','data-origin')==cam(i)['origin']
        for key in ['direction','up','right']:
            assert p.get_attribute('#axisDock','data-'+key)==cam(i)[key]
        click('#leavePlane')
    menu()
    old={'version':1,'bottom':240,'windows':[{'kind':'SCAM','place':'bottom','weight':1,'side':0,'rect':None,'view':{'mag':2,'choice':'S2'}}]}
    p.set_input_files('#layoutFile',{'name':'legacy.json','mimeType':'application/json','buffer':json.dumps(old).encode()})
    p.wait_for_selector('[data-window=SCAM]')
    assert not p.locator('.viewWin').count()
    assert p.get_attribute('[data-window=SCAM] [data-img=S2]','aria-pressed')=='true'
    assert p.get_attribute('[data-window=SCAM] [data-zoom="2"]','aria-pressed')=='true'
    print(engine,'main vs locked camera bases, FOV and origin, legacy v1 OK',flush=True)
    assert not errors,errors
    print(engine,'dock, clone, JSON migration guards, 6-window sync, pointing, playback and inspector OK',flush=True)
    p.close()
with sync_playwright() as pw:
    for engine,flags in [('canvas2d',['--disable-webgl']),('webgl2',['--enable-unsafe-swiftshader','--use-angle=swiftshader'])]:
        if len(sys.argv)>1 and engine!=sys.argv[1]:continue
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=flags)
        run(browser,engine);browser.close()
