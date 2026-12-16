"""The demo runs, resets, takes keys, and has a presenter mode. Console errors fail the test (see conftest)."""

import pytest
from playwright.sync_api import expect

from conftest import DEMO

# Everything about the demo except its per-frame counters, as one string, to see that a key did something.
STATE_JS = """() => {
    const demo = document.querySelector('[data-demo]');
    const attrs = [...demo.attributes].map(a => `${a.name}=${a.value}`)
        .filter(a => !a.startsWith('data-sim-time=') && !a.startsWith('data-spike-count='));
    const buttons = [...document.querySelectorAll('[data-preset]')]
        .map(b => `${b.getAttribute('aria-pressed')}|${b.className}`);
    return JSON.stringify([attrs, buttons]);
}"""


def sim_time(page):
    return float(page.locator("[data-demo]").get_attribute("data-sim-time") or 0)


@pytest.fixture
def demo(page, site):
    page.goto(f"{site.url}demos/{DEMO}/")
    expect(page.locator("html")).to_have_attribute("data-demo-ready", "true")
    return page


def test_demo_has_canvases_and_controls(demo):
    box = demo.locator(f'[data-demo="{DEMO}"]')
    for canvas in ("path", "ratemap"):
        expect(box.locator(f'canvas[data-canvas="{canvas}"]')).to_be_visible()
    for control in ('[data-preset="1"]', '[data-preset="2"]', '[data-preset="3"]',
                    '[data-action="reset"]', '[data-action="play"]'):
        expect(demo.locator(control)).to_be_visible()


@pytest.mark.parametrize("how", ["button", "r key"])
def test_demo_runs_and_resets(demo, how):
    start = sim_time(demo)
    demo.wait_for_timeout(1500)
    assert sim_time(demo) > start, "data-sim-time did not increase"
    if how == "button":
        demo.locator('[data-action="reset"]').click()
    else:
        demo.keyboard.press("r")
    demo.wait_for_function("() => Number(document.querySelector('[data-demo]').dataset.simTime) < 0.5",
                           timeout=2000)


def test_space_pauses_and_plays(demo):
    demo.keyboard.press(" ")
    demo.wait_for_timeout(300)
    paused = sim_time(demo)
    demo.wait_for_timeout(700)
    assert sim_time(demo) == paused, "still running after space"
    demo.keyboard.press(" ")
    demo.wait_for_timeout(700)
    assert sim_time(demo) > paused, "did not start again after a second space"


def test_key_2_changes_state(demo):
    before, t = demo.evaluate(STATE_JS), sim_time(demo)
    demo.keyboard.press("2")
    # Either the demo restarted (sim time dropped) or its attributes or preset buttons changed.
    demo.wait_for_function(
        f"([before, t]) => Number(document.querySelector('[data-demo]').dataset.simTime) < t"
        f" || ({STATE_JS})() !== before",
        arg=[before, t], timeout=2000,
    )


def test_present_mode_hides_sidebar(page, site):
    page.goto(f"{site.url}demos/{DEMO}/?present=1")
    expect(page.locator("html")).to_have_attribute("data-present", "true")
    expect(page.locator("html")).to_have_attribute("data-demo-ready", "true")
    expect(page.locator('canvas[data-canvas="path"]')).to_be_visible()
    for aside in page.locator("aside").all():
        expect(aside).to_be_hidden()
