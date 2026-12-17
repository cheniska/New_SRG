"""Run from the repo root after node export-github.mjs. Requires Playwright Chromium."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

pages = {
    'scylla-globe': ('SC', 7, 'seafloor'),
    'borea-globe': ('BO', 5, 'ice'),
    'tsremin-atlas': ('TS', 4, 'cover'),
    'tarvak-atlas': ('Z0', 2, ''),
}
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    standard = None
    for slug, (prefix, count, native) in pages.items():
        page = browser.new_page(viewport={'width': 1100, 'height': 800})
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.set_default_timeout(120000)
        page.goto(Path('wiki', slug + '.html').resolve().as_uri())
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
        assert not errors, errors
        print(slug, 'OK')
        page.close()
    browser.close()
