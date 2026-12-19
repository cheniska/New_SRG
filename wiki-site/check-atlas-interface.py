"""Run from the repo root after node export-github.mjs. Requires Playwright Chromium."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os
import struct
import sys
from playwright.sync_api import sync_playwright

pages = {
    'scylla-globe': ('SC', 7, 'seafloor'),
    'borea-globe': ('BO', 5, 'ice'),
    'tsremin-atlas': ('TS', 4, 'cover'),
    'tarvak-atlas': ('Z0', 2, ''),
}
class WikiHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=Path(__file__).resolve().parents[1], **kwargs)

    def log_message(self, fmt, *args):
        if len(args) > 1 and args[1] not in ("200", "304"):
            super().log_message(fmt, *args)


with ThreadingHTTPServer(("127.0.0.1", 0), WikiHandler) as server, sync_playwright() as pw:
    Thread(target=server.serve_forever, daemon=True).start()
    base = sys.argv[1].rstrip("/") if len(sys.argv) > 1 else f"http://127.0.0.1:{server.server_port}/wiki"

    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    standard = None
    for slug, (prefix, count, native) in pages.items():
        page = browser.new_page(viewport={'width': 1100, 'height': 800}, device_scale_factor=3)
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.set_default_timeout(120000)
        page.goto(f'{base}/{slug}.html')
        menu = page.locator('[data-maps=common]')
        menu.wait_for()
        page.wait_for_function("document.querySelector('#layer').disabled===false")
        if slug == 'scylla-globe':
            page.wait_for_function("document.querySelector('#stats').innerText.includes('Суша')")
        labels = menu.locator('option').all_text_contents()[1:]
        if standard is None:
            standard = labels
        assert labels == standard and len(labels) == 23
        assert page.eval_on_selector_all('#extra option','els=>els.slice(1).map(o=>o.value)') == [
            prefix + str(i+1) for i in range(count)]
        menu.select_option('G01')
        for control in ['#grid', '#prev', '#next', '#maxZoom', '#resolution',
                        '#downloadTexture', '#downloadView', '.atlas-filters summary']:
            page.locator(control).wait_for(state='visible')
        page.set_viewport_size({'width': 390, 'height': 844})
        assert page.evaluate('document.documentElement.scrollWidth <= 390')
        page.select_option('#extra', prefix+'1')
        assert page.input_value('#layer') == native
        surface = '#overlay' if slug in ('tsremin-atlas','borea-globe') else '#globe'
        page.wait_for_function("""selector => {
            const c=document.querySelector(selector);
            return c.width===3*c.clientWidth && c.height===3*c.clientHeight
        }""",arg=surface)
        if slug=='borea-globe':
            page.select_option('#extra','BO3')
            assert page.input_value('#layer')=='seismic'
            assert 'индекс' in page.inner_text('#stats')
            page.locator(surface).click()
            assert 'индекс' in page.inner_text('#selection')
        page.click('#maxZoom')
        page.wait_for_function("""() => /500 м|0[.,]50 км/.test(document.querySelector('#coords').innerText)""")
        dims=page.locator(surface).evaluate('c=>[c.width,c.height]')
        with page.expect_download() as download:
            page.click('#downloadView')
        with open(download.value.path(),'rb') as png:
            header=png.read(24)
            assert header[:4]==b'\x89PNG' and list(struct.unpack('>II',header[16:24]))==dims
        print(slug, dims, page.inner_text('#coords'),flush=True)
        assert not errors, errors
        print(slug, 'OK')
        page.close()
    browser.close()
