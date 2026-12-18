# 뱅셀 수정 회귀 점검 (배포 전 실행): python3 -I tests/bsf_check.py <index.html 절대경로>
# 확인: 페이지 오류 0건 · 첫 화면 숫자 불변 · 전체 승인 후 대분류 미분류 0건 · 자가 점검 전부 통과 · 전체 원복 시 첫 화면 숫자 복귀
import asyncio, re, sys
from playwright.async_api import async_playwright
SNAP = "()=>{const r=dashboardData.transactionRecords;return r.length+'|'+r.reduce((a,x)=>a+Number(x.amount||0),0)}"
async def main(path):
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1700, 'height': 950}); errs = []
        pg.on('pageerror', lambda x: errs.append(str(x)))
        await pg.route(re.compile(r'^https?://(?!cdn)'), lambda r: asyncio.ensure_future(r.abort()))
        await pg.goto('file://' + path, timeout=120000, wait_until='domcontentloaded'); await pg.wait_for_timeout(7000)
        await pg.evaluate("setView('bangsel-fix')"); await pg.wait_for_timeout(2500)
        first = await pg.evaluate(SNAP); fails = []
        await pg.evaluate("bsfAsk('approve-all')"); await pg.wait_for_timeout(2500)
        un = await pg.evaluate("dashboardData.transactionRecords.filter(r=>!r.mainCat||r.mainCat==='미분류').length")
        if un: fails.append(f'대분류 미분류 {un}건')
        await pg.evaluate("bsfSelfCheck()")
        for x in await pg.evaluate("bsfState.self.res"):
            if not x[2]: fails.append('점검 실패: ' + ' | '.join(map(str, x)))
        await pg.evaluate("bsfAsk('revert-all')"); await pg.evaluate("bsfConfirm()"); await pg.wait_for_timeout(2500)
        if await pg.evaluate(SNAP) != first: fails.append('원복 후 첫 화면 숫자 불일치')
        if errs: fails.append('페이지 오류: ' + errs[0])
        print('통과' if not fails else '실패: ' + '; '.join(fails)); await b.close(); sys.exit(1 if fails else 0)
asyncio.run(main(sys.argv[1]))
