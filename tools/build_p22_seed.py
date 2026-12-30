#!/usr/bin/env python3
"""2-2 주머니 가계부(pocket/index.html)에 미리 보여 줄 첫 화면을 다시 만들어 넣는다.
데이터·코드를 수정한 뒤 배포 전에 실행: python3 tools/build_p22_seed.py
(실행하지 않으면 옛 화면은 자동으로 버려지고, 첫 접속에 대기 화면이 다시 보인다.)
필요: playwright, google-chrome"""
import functools, http.server, json, pathlib, re, threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
PAGE = ROOT / 'pocket' / 'index.html'
SEED = re.compile(r'<script type="text/p22-seed" id="p22-seed-d"[^>]*>.*?</script>\r?\n', re.S)
MARK = '<script id="p22-asset-js">'
VIEWS = {'d': (1794, 956), 'm': (390, 844)}

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

def read():
    with open(PAGE, encoding='utf-8', newline='') as f: return f.read()

def write(text):
    with open(PAGE, 'w', encoding='utf-8', newline='') as f: f.write(text)

def main():
    write(SEED.sub('', read()))
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = 'http://127.0.0.1:%d/pocket/index.html' % srv.server_port
    out, fp = {}, set()
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for key, (w, h) in VIEWS.items():
            page = browser.new_page(viewport={'width': w, 'height': h})
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.route(re.compile(r'^https?://(?!127\.0\.0\.1)'), lambda r: r.abort())
            page.goto(url, timeout=300000)
            page.wait_for_function("localStorage.getItem('p22.firstScreen.v1')", timeout=120000)
            html = json.loads(page.evaluate("localStorage.getItem('p22.firstScreen.v1')"))['html']
            assert not errors, errors
            html, n = re.subn(r'<base href="[^"]*">', '<base href="__P22_BASE__">', html, count=1)
            assert n == 1 and '127.0.0.1' not in html, 'local address left in screen'
            # 저화질 그림(용량 큼)은 화면 저장본에 중복해 넣지 않고 표시할 때 다시 끼워 넣는다
            html = re.sub(r'<style id="p22-board-lq">.*?</style>', '__P22_LQ__', html, count=1, flags=re.S)
            out[key] = {'w': w, 'html': html}
            fp.add(page.evaluate('window.__p22Fp'))
            page.close()
        browser.close()
    srv.shutdown()
    assert len(fp) == 1, fp
    text = read()
    nl = '\r\n' if '\r\n' in text else '\n'
    data = json.dumps(out, ensure_ascii=False).replace('<', '\\u003c')
    tag = '<script type="text/p22-seed" id="p22-seed-d" data-fp="%d">%s</script>%s' % (fp.pop(), data, nl)
    assert text.count(MARK) == 1
    write(text.replace(MARK, tag + MARK))
    print('ok: 첫 화면 %d KB 삽입' % (len(data.encode()) // 1024))

if __name__ == '__main__':
    main()
