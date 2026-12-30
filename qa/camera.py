"""Offline camera regression. Use --renderer canvas2d for a quick check."""
import argparse
import json
import math
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

OFFLINE = Path(__file__).resolve().parents[1] / "preview" / "EUV-Lab-FocusUp.html"
AXES = "xyz"
EPS = 1e-3


def pose(page):
    """Read the orthonormal camera basis in the physical X, Y, Z frame."""
    data = page.locator("#axisDock").evaluate("e => ({...e.dataset})")
    direction, up = (tuple(map(float, data[k].split(","))) for k in ("direction", "up"))
    for vector in (direction, up):
        assert len(vector) == 3 and abs(math.hypot(*vector) - 1) < EPS, data
    assert abs(sum(x * y for x, y in zip(direction, up))) < EPS, data
    return direction, up


def view(page, axis, sign="+", *, touch=False):
    button = page.locator(f'#axisDock button[data-align-axis="{axis}"]')
    button.tap() if touch else button.click()
    page.locator(f'#axisDock[data-facing="{sign}{axis}"]').wait_for()
    direction, up = pose(page)
    expected = tuple((1 if sign == "+" else -1)*(-1 if k=="y" else 1) if k == axis else 0 for k in AXES)
    assert math.dist(direction, expected) < EPS, (direction, expected)
    return direction, up


def action(page, selector, *, touch=False):
    # Both a persistent panel and a panel that closes after selection are usable.
    button = page.locator(selector)
    if not button.is_visible():
        menu = page.locator("#axisMenu")
        menu.tap() if touch else menu.click()
    button.tap() if touch else button.click()


def lock(page, axis, *, touch=False):
    action(page, f'button[data-lock-axis="{axis}"]', touch=touch)
    page.locator(f'#axisDock[data-lock="{axis}"]').wait_for()


def close_panel(page):
    if page.locator('button[data-lock-axis="free"]').is_visible():
        page.click("#axisMenu")


def reset(page, initial):
    action(page, "#cameraReset")
    page.locator('#axisDock[data-lock="free"]').wait_for()
    close_panel(page)
    actual = pose(page)
    assert all(math.dist(a, b) < EPS for a, b in zip(actual, initial)), (initial, actual)


def drag(page):
    close_panel(page)
    rect = page.locator("#space").bounding_box()
    x, y = rect["x"] + rect["width"] * .41, rect["y"] + rect["height"] * .47
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + 72, y + 28, steps=5)
    page.mouse.up()
    page.locator('#axisDock[data-facing="oblique"]').wait_for()
    return pose(page)


def stroke(page, x0, y0, dx, dy):
    close_panel(page)
    rect = page.locator("#space").bounding_box()
    x = rect["x"] + rect["width"] * .5 + x0
    y = rect["y"] + rect["height"] * .5 + y0
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x+dx, y+dy, steps=5)
    page.mouse.up()
    page.evaluate("() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")
    return pose(page)


def snapshot(page):
    page.click("#export")
    with page.expect_download() as download:
        page.locator(".option").first.click()
    return json.loads(download.value.path().read_text())


def check(page, renderer):
    page.set_default_timeout(18000)
    page.set_content(OFFLINE.read_text())
    page.locator("#fuControls").wait_for()
    page.locator('#axisDock[data-facing="oblique"]').wait_for()
    assert page.get_attribute("#space", "data-renderer") == renderer
    initial = pose(page)
    original = snapshot(page)

    for axis in AXES:
        view(page, axis)
        view(page, axis, "-")
    # +Z points from PF to IF. In this projection +X is down, +Y right.
    direction, up = view(page, "z")
    assert math.dist(up, (-1, 0, 0)) < EPS, up
    assert stroke(page, 0, 0, 45, 0)[0][1] < -.01
    view(page, "z")
    assert stroke(page, 0, 0, 0, 45)[0][0] < -.01
    for key, axis in [('ArrowRight', 1), ('ArrowDown', 0)]:
        view(page, "z")
        page.press('#space', key)
        assert abs(pose(page)[0][axis]+math.sin(math.radians(5))) < EPS
    view(page, "z")
    lock(page, "z")
    # Looking axially, a downward drag on the right rolls the image clockwise.
    assert stroke(page, 80, 0, 0, 30)[1][1] < -.1
    view(page, "z")
    first = page.locator("#space").evaluate("c => c.toDataURL()")
    action(page, 'button[data-turn="15"]')
    turned, rolled = pose(page)
    assert math.dist(direction, turned) < EPS
    chord = 2 * math.sin(math.radians(15) / 2)
    assert abs(math.dist(up, rolled) - chord) < EPS, (up, rolled)
    # Verify the canvas itself updates, including when direction is unchanged.
    page.evaluate("() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")
    assert first != page.locator("#space").evaluate("c => c.toDataURL()")
    action(page, 'button[data-turn="-15"]')
    assert math.dist(up, pose(page)[1]) < EPS
    # Right-handed quarter turn about Y maps physical +Z to +X and back.
    lock(page, "y")
    page.fill("#axisAngle", "90")
    page.press("#axisAngle", "Enter")
    page.locator('#axisDock[data-facing="+x"]').wait_for()
    page.fill("#axisAngle", "361")
    page.click("#applyAngle")
    assert page.locator("#axisAngle").evaluate("e => e.validity.rangeOverflow")
    assert math.dist(pose(page)[0], (1, 0, 0)) < EPS
    page.fill("#axisAngle", "-90")
    page.click("#applyAngle")
    page.locator('#axisDock[data-facing="+z"]').wait_for()
    lock(page, "x")
    moved, _ = drag(page)
    assert abs(moved[0]) < EPS and moved[1] < -.01, moved
    lock(page, "free")
    free, _ = drag(page)
    assert math.dist(moved, free) > .01, (moved, free)
    reset(page, initial)
    page.press("#space", "Shift+x")
    page.locator('#axisDock[data-facing="-x"]').wait_for()
    page.press("#space", "Home")
    page.locator('#axisDock[data-facing="oblique"]').wait_for()
    assert math.dist(initial[0], pose(page)[0]) < EPS
    assert page.is_visible("#fuControls")
    assert snapshot(page) == original

    page.click("#home")
    page.locator("#fuControls").wait_for(state="hidden")
    page.locator('#axisDock[data-facing="oblique"]').wait_for()
    machine = pose(page)
    view(page, "x")
    lock(page, "y")
    moved, _ = drag(page)
    assert abs(moved[1]) < EPS and abs(moved[2]) > .01, moved
    reset(page, machine)
    assert page.is_hidden("#fuControls")
    assert snapshot(page) == original

    # On phones the controls must be reachable by a real tap, without scrolling sideways.
    page.set_viewport_size({"width": 360, "height": 760})
    page.locator("#enterFu").tap()
    page.locator("#fuControls").wait_for()
    view(page, "y", touch=True)
    view(page, "y", "-", touch=True)
    lock(page, "z", touch=True)
    action(page, 'button[data-turn="15"]', touch=True)
    page.locator('#axisDock[data-facing="oblique"]').wait_for()
    assert abs(pose(page)[0][2]) < EPS
    close_panel(page)
    page.locator("#expand").tap()
    page.locator(".scene.big #axisDock").wait_for()
    view(page, "z", touch=True)
    lock(page, "y", touch=True)
    page.keyboard.press("Escape")
    assert page.is_hidden("#axisPanel") and page.is_visible(".scene.big")
    page.keyboard.press("Escape")
    page.locator("#switches #axisDock").wait_for()
    assert page.evaluate("document.body.scrollWidth <= innerWidth")
    assert snapshot(page) == original


def run(pm, renderer):
    args = ["--disable-webgl"] if renderer == "canvas2d" else [
        "--enable-unsafe-swiftshader", "--use-angle=swiftshader"]
    browser = pm.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=args)
    try:
        context = browser.new_context(viewport={"width": 1366, "height": 840}, offline=True,
                                      has_touch=True, accept_downloads=True, reduced_motion="reduce")
        page = context.new_page()
        errors, external = [], []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("request", lambda r: external.append(r.url) if r.url.startswith(("https:", "http:")) else None)
        check(page, renderer)
        assert not errors and not external, (errors, external)
        print(f"{renderer} OK · six views, roll, constrained/free orbit, reset, touch, unchanged case", flush=True)
    finally:
        browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--renderer", choices=("both", "canvas2d", "webgl2"), default="both")
    choice = parser.parse_args().renderer
    with sync_playwright() as playwright:
        for backend in ("canvas2d", "webgl2") if choice == "both" else (choice,):
            run(playwright, backend)
