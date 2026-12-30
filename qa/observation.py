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
    def data(attr):
        return list(map(float,p.get_attribute('#sightPlane','data-'+attr).split(',')))
    def box(key):
        settle()
        assert p.get_attribute('#sightPlane','data-id')==key
        assert p.is_visible('#timePanel [data-port='+key+'].comparing')
        assert p.get_attribute('#sightPlane','data-aligned')=='true'
        axis=pose()
        # Analytic axes in physical X,Y,Z. Image right is u, top is -X.
        sn=1/math.sqrt(2)
        y,z={'S1':(-1,0),'S2':(.5,math.sqrt(.75)),'P1':(sn,sn),'P2':(-sn,sn)}[key]
        for given,expected in zip(axis[1:4],[(0,y,z),(-1,0,0),(0,z,-y)]):
            assert math.dist(list(map(float,given.split(','))),expected)<1e-8,(key,given,expected)
        x0,y0,x1,y1,x2,y2,x3,y3=data('corners')
        w,h=data('span')
        assert max(abs(x0-x3),abs(x1-x2),abs(y0-y1),abs(y2-y3))<.001
        assert 0<x0<x1 and 0<y0<y3 and abs((x1-x0)/w-(y3-y0)/h)<.001
        assert abs((x1-x0)/w-axis[6])<.001 and axis[5]==1
        # Project a world target point without using the app's projection code.
        x,y0t,z0t=map(float,p.get_attribute('#fuScene','data-target').split(','))
        a,b,c=data('origin')
        u=(y0t-a)*z-(z0t+70-c)*y
        v=-x-b
        expected=((x0+x1)/2+u*axis[6],(y0+y3)/2-v*axis[6])
        assert math.dist(expected,axis[7:])<.001,(key,expected,axis[7:])
        if key.startswith('P'):assert [w,h,a,b,c]==[600,390,0,0,70]
        for sel in ['#planeInfo','#planeRack','#fuCameraBar','#leavePlane','[data-probe=P2]']:
            r=p.locator(sel).bounding_box()
            outer=p.locator('#space').bounding_box()
            l,t=r['x']-outer['x'],r['y']-outer['y']
            assert l>=x1 or l+r['width']<=x0 or t>=y3 or t+r['height']<=y0,(sel,l,t,x0,y0,x1,y3)
        return w
    def drag(button):
        r=p.locator('#space').bounding_box()
        x,y=r['x']+r['width']/2,r['y']+r['height']/2
        p.mouse.move(x,y);p.mouse.down(button=button);p.mouse.move(x+66,y+31,steps=3);p.mouse.up(button=button)
    def save(name):
        p.mouse.move(4,5)
        p.screenshot(path='scratch/observation-'+mode+'-'+name+'.png')
    click('[data-mode=pure]')
    click('#plus');drag('left');drag('right')
    click('#axisMenu');click('[data-lock-axis=z]');p.keyboard.press('Escape')
    def target():
        return list(map(float,p.get_attribute('#fuScene','data-target').split(',')))
    initial=pose()
    first=target()
    assert initial[4]=='free' and initial[0]=='z'
    old=p.get_attribute('#epdscope','data-values')
    click('[data-probe=P1]');box('P1')
    click('#blendPlane');assert p.is_visible('#planePicture')
    p.select_option('#pcBand','euv')
    assert '带内' in p.inner_text('#planeLens')
    save('p1')
    assert old==p.get_attribute('#epdscope','data-values')
    click('[data-port=P2]');box('P2')
    # Matching hover points in the displayed raster and the 3-D plane.
    x0,y0,x1,_,_,y2,_,_=data('corners')
    area=p.locator('#space').bounding_box()
    p.mouse.move(area['x']+x0+.6*(x1-x0),area['y']+y0+.25*(y2-y0))
    assert p.is_visible('#mappedPixel') and p.is_visible('#planeProbe')
    assert p.get_attribute('#planeProbe','data-read').startswith('u 6')
    p.locator('[data-port=P2] canvas').hover()
    assert p.is_visible('#planeProbe')
    click('[data-mark=mp]');assert not p.is_visible('#planePicture')
    click('[data-probe=S1]');normal=box('S1')
    click('#timeROI');track=box('S1');assert track<normal
    click('#timeWide');assert box('S1')>=normal
    click('#timeWide');click('[data-port=S2]');box('S2')
    click('[data-mark=pp]');box('S2')
    click('[data-mark=rp]');box('S2')
    click('[data-mark=mp]');box('S2')
    save('s2')
    drag('left');settle()
    assert p.get_attribute('#sightPlane','data-aligned')=='false'
    save('orbit')
    click('#alignPlane');box('S2')
    click('[data-probe=S2]')
    # A free camera stays at the same physical location. The target, however,
    # moved between EUV peak and MP. Compensate that known translation.
    assert float(p.get_attribute('#timeDeck','data-ns'))==2000
    moved=initial.copy()
    for i,k in enumerate([3,2]):
        axis=map(float,initial[k].split(','))
        moved[7+i]+=sum(n*(y-x) for n,x,y in zip(axis,first,target()))*initial[6]*(-1 if i else 1)
    same(moved,pose())
    click('[data-mark=euv]');same(initial,pose())
    click('[data-mark=mp]')
    click('#fuTargetLock');tracked=pose()
    click('[data-probe=S2]');click('[data-mark=euv]');p.keyboard.press('Escape')
    same(tracked,pose())
    click('#rayMenu');click('#portNames');click('#closeLayers')
    click('[data-port=P1]');boxId=p.get_attribute('#sightPlane','data-id');assert boxId=='P1'
    click('#leavePlane');same(tracked,pose())
    click('#rayMenu');click('#portNames');click('#closeLayers')
    for lens in [1,2,3]:
        click('#fuViews button:nth-child('+str(lens)+')')
        click('#minus');prior=pose()
        click('[data-probe=S1]');box('S1')
        click('[data-probe=S1]');same(prior,pose())
    click('#summary [data-ds-camera=S1] .ds-view');box('S1')
    assert float(p.get_attribute('#timeDeck','data-ns'))==2000
    click('#leavePlane');same(prior,pose())
    click('#timeModeOpen');click('[data-mark=euv]');click('[data-probe=P1]')
    if mode=='canvas2d':
        for w,h in [(1280,720),(1366,768),(1920,1080),(1080,840)]:
            p.set_viewport_size(dict(width=w,height=h));box('P1')
    click('#expand');box('P1');p.keyboard.press('Escape')
    assert p.is_visible('.scene.big') and not p.is_visible('#observer')
    p.keyboard.press('Escape')
    click('[data-probe=P2]');click('#sections button:first-child');settle()
    assert not p.is_visible('#observer') and not p.is_visible('#leavePlane')
    print(mode,'observation axes, projected point, overlays, four lenses, crops, lock, exit and restore OK',flush=True)
    p.close()
Path('scratch').mkdir(exist_ok=True)
with sync_playwright() as pm:
    for engine,flags in [('canvas2d',['--disable-webgl']),('webgl2',['--enable-unsafe-swiftshader','--use-angle=swiftshader'])]:
        if len(sys.argv)>1 and engine!=sys.argv[1]:continue
        browser=pm.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=flags)
        run(browser,engine);browser.close()
