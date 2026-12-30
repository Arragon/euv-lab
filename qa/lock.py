"""Offline comparison of target-space pivots with camera motion, in both renderers."""
import argparse
import math
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

OFFLINE = Path(__file__).resolve().parents[1] / 'preview' / 'EUV-Lab-FocusUp.html'


def read(page, tracked=True):
    page.evaluate('() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))')
    if tracked:
        # Dock relocation can trigger another ResizeObserver after a breakpoint.
        page.wait_for_function("""() => {
            const s=document.querySelector('#fuScene').dataset,c=document.querySelector('#space')
            const [x,y]=s.pivot.split(',').map(Number)
            return s.tracking==='tracking' && Math.hypot(x-c.clientWidth/2,y-c.clientHeight/2)<.01
        }""")
    state = page.locator('#fuScene').evaluate("""e => {
        const {tracking, target, pivot, pixelsPerUm, compression, beamBounds}=e.dataset
        const axis=document.querySelector('#axisDock').dataset
        const c=document.querySelector('#space')
        return {tracking,target,pivot,pixelsPerUm,compression,beamBounds,lock:axis.lock,up:axis.up,
                direction:axis.direction,center:[c.clientWidth/2,c.clientHeight/2]}
    }""")
    assert 'NaN' not in str(state), state
    assert float(state['pixelsPerUm']) > 0 and float(state['compression']) > 0
    if tracked:
        assert state['tracking']=='tracking' and state['target'], state
        first,at,last=map(float,state['beamBounds'].split(','))
        assert first<at<last and page.is_visible('#fuBeamKey'),state
        assert math.dist(list(map(float, state['pivot'].split(','))),state['center']) < .01, state
    return state


def compare(a,b):
    for k in ('pixelsPerUm','compression','lock','up','direction'):
        assert a[k]==b[k], (k,a,b)


def run(pm, renderer):
    browser=pm.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=(
        ['--disable-webgl'] if renderer=='canvas2d' else ['--enable-unsafe-swiftshader','--use-angle=swiftshader']))
    page=browser.new_page(viewport={'width':1440,'height':900},offline=True,has_touch=True)
    page.set_default_timeout(18000)
    errors=[]
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda req:errors.append(req.url) if req.url.startswith(('https:', 'http:')) else None)
    page.set_content(OFFLINE.read_text())
    page.wait_for_selector('#fuTargetLock')
    assert page.get_attribute('#space','data-renderer')==renderer
    click=page.click
    def save(name):
        if os.getenv('LOCK_SHOTS'):
            page.locator('.scene').screenshot(path='scratch/'+name+'-'+renderer+'.png')
    def beam(name):
        click('[data-beam='+name+']')
        return read(page)
    assert read(page,False)['tracking']=='free'
    original=page.inner_text('#results')
    save('default')
    click('#fuTargetLock')
    full=read(page)
    assert float(full['compression']) > 1
    save('tracking')
    click('#plus')
    page.press('#space','ArrowUp')
    a=read(page)
    assert float(a['pixelsPerUm'])>float(full['pixelsPerUm']) and a['direction']!=full['direction']
    compare(a,beam('pp'))
    save('tracking-pp')
    compare(a,beam('rp'))
    compare(a,beam('mp'))
    click('[data-stepz="1"]')
    compare(a,read(page))
    click('[data-stepz="-1"]')
    compare(a,read(page))
    assert page.inner_text('#results')==original
    page.press('#space','Home')
    assert read(page,False)['tracking']=='free'
    for i in (1,2):
        page.locator('#fuViews button').nth(i).click()
        initial=read(page)
        save('close'+str(i))
        assert float(initial['compression'])==1
        click('#axisMenu')
        click('[data-lock-axis=y]')
        click('[data-turn="15"]')
        click('#axisMenu')
        click('#plus')
        mp=read(page)
        pp=beam('pp')
        save('close'+str(i)+'pp')
        rp=beam('rp')
        compare(mp,pp);compare(mp,rp)
        assert len({mp['target'],pp['target'],rp['target']})==3
        # Chamber X increases in the direction of the falling droplet.
        assert float(pp['target'].split(',')[0]) < float(rp['target'].split(',')[0]) < float(mp['target'].split(',')[0])
        click('[data-edit=timing]')
        page.fill('#n-rpLead','0')
        page.press('#n-rpLead','Enter')
        invalid=read(page,False)
        assert invalid['tracking']=='pending' and not invalid['target']
        assert not invalid['beamBounds'] and not page.is_visible('#fuBeamKey')
        compare(mp,invalid)
        page.fill('#n-rpLead','160')
        page.press('#n-rpLead','Enter')
        click('[data-edit=optics]')
        compare(mp,read(page))
        compare(mp,beam('mp'))
        assert page.inner_text('#results')==original
        page.press('#space','t')
        assert read(page,False)['tracking']=='free'
        click('[data-beam=pp]')
        loose=read(page,False)
        compare(mp,loose)
        assert math.dist(list(map(float,loose['pivot'].split(','))),loose['center'])>5
        page.press('#space','t')
        compare(pp,read(page))
        page.press('#space','Home')
        compare(initial,read(page))
        box=page.locator('#space').bounding_box()
        x,y=box['x']+box['width']/2,box['y']+box['height']/2
        page.mouse.move(x,y);page.mouse.down(button='right')
        page.mouse.move(x+32,y+18,steps=4);page.mouse.up(button='right')
        moved=read(page,False)
        assert moved['tracking']=='free'
        assert math.dist([moved['center'][0]+32,moved['center'][1]+18],list(map(float,moved['pivot'].split(',')))) < .01
        click('#fuTargetLock')
        compare(initial,read(page));compare(initial,beam('mp'))
    # Expanded mode must allow comparison without returning to the side panel.
    for w in (1366,360):
        page.set_viewport_size({'width':w,'height':820})
        page.tap('#expand')
        page.wait_for_selector('.scene.big #fuPulsePick')
        mp=read(page)
        page.tap('[data-fu-pulse=pp]')
        pp=read(page)
        assert pp['target']!=mp['target']
        compare(mp,pp)
        page.press('#space','2')
        rp=read(page)
        assert rp['target'] not in (pp['target'],mp['target'])
        compare(mp,rp)
        page.press('#space','3')
        compare(mp,read(page))
        assert read(page)['target']==mp['target']
        save('expanded'+str(w))
        page.tap('#expand')
        page.wait_for_selector('#fuPulsePick',state='hidden')
    for w in (1080,990,825,720,390,360,320):
        page.set_viewport_size({'width':w,'height':820})
        read(page)
        assert page.evaluate("""() => {
          const r=s=>document.querySelector(s).getBoundingClientRect()
          const a=r('#fuCameraBar'),b=r('.sceneTop .tools'),c=r('#space')
          return a.left>=c.left && a.right<=c.right && (a.right<b.left || a.top>=b.bottom) &&
              document.body.scrollWidth<=innerWidth
        }"""),w
        page.tap('#fuTargetLock')
        assert read(page,False)['tracking']=='free'
        page.tap('#fuTargetLock')
        read(page)
        save('width'+str(w))
    page.click('#reset')
    page.press('#space','2')
    assert not page.is_checked('#rpToggle')
    assert page.get_attribute('[data-fu-pulse=mp]','aria-pressed')=='true'
    assert not errors,errors
    browser.close()
    print(renderer,'OK · tracked PP/RP/MP, scale, direction, pan, invalid timing, reset and mobile',flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--renderer',choices=('both','canvas2d','webgl2'),default='both')
    choice=parser.parse_args().renderer
    with sync_playwright() as pm:
        for renderer in ('canvas2d','webgl2') if choice=='both' else (choice,):
            run(pm,renderer)
