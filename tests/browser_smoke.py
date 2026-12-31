"""Play the built game on an ephemeral local server. No production connections."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
import sys
from threading import Thread

from playwright.sync_api import expect, sync_playwright

DIST = Path(__file__).resolve().parents[1] / 'dist'


def play(browser, url, width):
    context = browser.new_context(viewport={'width': width, 'height': 844},
                                  has_touch=width < 500, reduced_motion='reduce')
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))

    def button(name):
        return page.get_by_role('button', name=name, exact=isinstance(name, str))

    def pick(position, name):
        button('Pick a player').click()
        box = page.get_by_role('searchbox', name=f'Search {position} players')
        expect(box).to_be_focused()
        box.fill(name)
        box.press('Enter')
        expect(page.get_by_role('dialog')).to_have_count(0)

    try:
        page.goto(url)
        expect(button('Daily')).to_have_attribute('aria-pressed', 'true')
        button('How to play').click()
        page.keyboard.press('Escape')
        expect(button('How to play')).to_be_focused()
        button('Rav’s five').click()
        pick('PG', 'Stephen Curry')
        page.reload()
        button('Rav’s five').click()
        expect(button(re.compile(r'^Court PG, Stephen Curry'))).to_be_visible()
        for pos, name in [('SG', 'Kobe Bryant'), ('SF', 'LeBron James'),
                          ('PF', 'Tim Duncan'), ('C', 'Hakeem Olajuwon')]:
            pick(pos, name)
        button('Submit lineup').click()
        expect(page.get_by_text('Guess 2 of 5')).to_be_visible()
        expect(button(re.compile(r'^Court PG,'))).to_be_disabled()
        pick('SG', 'Michael Jordan')
        button('Submit lineup').click()
        expect(page.get_by_text('You found all five in 2 guesses.')).to_be_visible()
        button('New practice game').click()
        expect(button('Practice')).to_have_attribute('aria-pressed', 'true')
        expect(page.get_by_text('Guess 1 of 5')).to_be_visible()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert not errors, errors
        print(f'{width}px passed')
    finally:
        context.close()


if __name__ == '__main__':
    if not (DIST / 'index.html').is_file():
        raise SystemExit('Run npm run build first')
    handler = partial(SimpleHTTPRequestHandler, directory=str(DIST))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            engine = {'chromium': pw.chromium, 'webkit': pw.webkit}[sys.argv[1]]
            browser = engine.launch()
            try:
                for width in (390, 1280):
                    play(browser, f'http://127.0.0.1:{server.server_port}/', width)
            finally:
                browser.close()
        finally:
            server.shutdown()
