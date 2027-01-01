#!/usr/bin/env python3
"""2번 가계부 「3번 월별 차이」 저장값 갱신.

뱅셀 RAW 또는 재무 엑셀을 교체한 뒤 저장소 루트에서 실행합니다.
    python3 -I tools/build_recon3.py
- 3번 값: pocket/index.html 의 p22-xlreview(재무 엑셀 1.리뷰_26년)
- 6번 값: index.html 의 defaultData.asset(뱅셀 자산 RAW). 화면의 __assetShared 와 같은 계산식
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MAIN = ROOT / 'index.html'
OWNERS = ('성현', '지혜')


def read_json(text, marker, start=0):
    i = text.index(marker, start) + len(marker)
    while text[i] in ' \n':
        i += 1
    obj, end = json.JSONDecoder().raw_decode(text, i)
    return obj, i, end


def review_rows():
    html = (ROOT / 'pocket' / 'index.html').read_text(encoding='utf-8')
    m = re.search(r'<script[^>]*id="p22-xlreview"[^>]*>', html)
    return json.loads(html[m.end():html.index('</script>', m.end())])['rows']


def series_values(rows):
    def find(first, second, after=0):
        for i in range(after, len(rows)):
            t = rows[i]['t']
            if t[0].startswith(first) and t[1] == second:
                return i
        raise SystemExit(f'재무 리뷰 행을 찾지 못했습니다: {first} {second}')

    total = rows[find('총계', '')]['v']
    stock = find('③', '손익')
    stock_in = rows[find('', '수입', stock + 1)]['v']
    estate = rows[find('④', '손익')]['v']
    return total, stock_in, estate


def cell(values, year, month):
    i = 1 + (year - 2019) * 13 + month - 1
    if i >= len(values):
        raise SystemExit(f'재무 리뷰에 {year}-{month:02d} 열이 없습니다.')
    v = values[i]
    return float(v) if isinstance(v, (int, float)) else 0.0


POCKETS = ('근로', '사업', '주식', '부동산')


def cell0(values, n):
    v = values[n] if n < len(values) else 0
    return float(v) if isinstance(v, (int, float)) else 0.0


def pocket_parts(rows, months):
    """①~④ 주머니별 월 손익과, 주머니마다 금액이 큰 항목 3개. 지출 금액은 음수로 저장돼 있다."""
    heads = [i for i, x in enumerate(rows) if x['l'] == 0]
    pk, tops = [], [[] for _ in months]
    for mark, name in zip('①②③④', POCKETS):
        h = next((i for i in heads if rows[i]['t'][0].startswith(mark)), None)
        if h is None:
            raise SystemExit(f'재무 리뷰에 {mark} 주머니가 없습니다.')
        end = next((i for i in heads if i > h), len(rows))
        def clean(x):
            label = next((t for t in x['t'] if t), '')
            return re.sub(r'^[A-Z]-[\d-]+\.\s*', '', re.sub(r'\s*(\[.*?\]|\(\+\))', '', label)).strip()

        def children(i):
            out = []
            for k in range(i + 1, end):
                if rows[k]['l'] <= rows[i]['l']:
                    break
                if rows[k]['l'] == rows[i]['l'] + 1 and '차이 조정' not in ''.join(rows[k]['t']):
                    out.append(k)
            return out

        leaves = []

        def walk(i):
            kids = children(i)
            if not kids:
                leaves.append((clean(rows[i]), rows[i]['v']))
                return
            for k in kids:
                walk(k)
            size = len(rows[i]['v'])
            rest = [cell0(rows[i]['v'], n) - sum(cell0(rows[k]['v'], n) for k in kids) for n in range(size)]
            if any(abs(v) >= 10000 for v in rest):
                leaves.append((clean(rows[i]), rest))

        for i in range(h + 1, end):
            if rows[i]['l'] == 1 and rows[i]['t'][1] in ('수입', '지출', '사업 지출') and children(i):
                walk(i)
        values = []
        for j, k in enumerate(months):
            year, mon = int(k[:4]), int(k[5:])
            net = cell(rows[h]['v'], year, mon)
            values.append(round(net))
            items = {}
            for label, v in leaves:
                items[label] = items.get(label, 0) + cell(v, year, mon)
            rest = net - sum(items.values())
            if abs(rest) >= 10000:
                items['기타'] = items.get('기타', 0) + rest
            top = sorted(((n, round(v)) for n, v in items.items() if abs(v) >= 10000), key=lambda t: -abs(t[1]))[:3]
            tops[j].append(top)
        pk.append(values)
    return pk, tops


def asset_snapshot(data):
    asset = data['asset']
    out = {}
    for owner in OWNERS:
        items = [x for x in asset['assetItemsAll'] if str(x.get('member', '')).endswith(owner)]
        debts = [x for x in asset['liabilityItems'] if str(x.get('member', '')).endswith(owner)]
        inv = [x for x in asset['investmentItemsAll'] if str(x.get('member', '')).endswith(owner)]
        names = {r['sourceName'] for r in data['transactionRecords'] if owner in str(r.get('sourceName', ''))}
        dates = sorted(f'20{a}-{b}-{c}' for n in names for a, b, c in re.findall(r'_(\d{2})\.(\d{2})\.(\d{2})', n))
        if not items or not dates:
            raise SystemExit(f'{owner} 자산 RAW 를 찾지 못했습니다.')
        cats = {}
        for x in items:
            cats[x['category']] = cats.get(x['category'], 0) + x['amount']
        total = sum(x['amount'] for x in items)
        debt = sum(x['amount'] for x in debts)
        out[owner] = {
            'date': dates[-1], 'cats': cats, 'asset': total, 'debt': debt, 'net': total - debt,
            'pl': sum((x.get('value') or 0) - (x.get('principal') or 0) for x in inv),
        }
    return out


def main():
    html = MAIN.read_text(encoding='utf-8')
    data, _, _ = read_json(html, 'const defaultData = ')
    d, start, end = read_json(html, 'const D=', html.index('const D={"months"'))
    snap = asset_snapshot(data)
    month = max(s['date'][:7] for s in snap.values())
    r = d['recon3']

    months = list(r['months'])
    y, m = map(int, months[-1].split('-'))
    while months[-1] < month:
        y, m = (y + 1, 1) if m == 12 else (y, m + 1)
        months.append(f'{y}-{m:02d}')
    if month != months[-1]:
        raise SystemExit(f'자산 기준월({month})이 저장된 마지막 월({months[-1]})보다 이전입니다.')
    if len(months) > len(r['months']) + 1:
        raise SystemExit('두 달 이상 비어 있습니다. 중간 월의 자산 RAW 가 필요합니다.')

    total, stock_in, estate = series_values(review_rows())
    if not cell(total, int(month[:4]), int(month[5:])):
        raise SystemExit(f'재무 리뷰의 {month} 총계가 비어 있습니다. 2-2 데이터부터 갱신하세요.')

    cum = sum(cell(total, year, 13) for year in range(2019, 2026))
    l3 = []
    for k in months:
        year, mon = map(int, k.split('-'))
        if year > 2025:
            cum += cell(total, year, mon)
        l3.append(round(cum))
    r['months'] = months
    r['l3'] = l3
    r['st3'] = [round(cell(stock_in, int(k[:4]), int(k[5:]))) for k in months[1:]]
    r['re3'] = [cell(estate, 2026, 1), cell(estate, 2026, 2)]

    rows = review_rows()
    r['pk'], r['top'] = pocket_parts(rows, months)
    for j in range(1, len(months)):
        if abs(sum(p[j] for p in r['pk']) - (l3[j] - l3[j - 1])) > 10:
            raise SystemExit(f'{months[j]} 주머니 4개의 합이 3번 월 증감과 다릅니다.')

    i = months.index(month)
    both = lambda f: sum(f(s) for s in snap.values())

    def put(values, v):
        del values[i:]
        values.append(v)

    for key in ('l6', 'l6a'):
        put(r[key], both(lambda s: s['net']))
    put(r['pl'], both(lambda s: s['pl']))
    put(r['comp']['투자'], both(lambda s: s['cats'].get('투자성 자산', 0)))
    put(r['comp']['현금'], both(lambda s: s['cats'].get('자유입출금 자산', 0)))
    put(r['comp']['부동산·실물'], both(lambda s: s['cats'].get('부동산', 0) + s['cats'].get('기타 실물 자산', 0)))
    put(r['comp']['부채'], both(lambda s: s['debt']))

    for owner, s in snap.items():
        d['nw'][owner][month] = {k: s[k] for k in ('date', 'net', 'asset', 'debt')}
    if month not in d['months']:
        d['months'] = sorted(d['months'] + [month])

    new = json.dumps(d, ensure_ascii=False, separators=(',', ':'))
    MAIN.write_text(html[:start] + new + html[end:], encoding='utf-8')
    print(f'갱신 완료: {months[0]} ~ {months[-1]} · 3번 {l3[i]:,} · 6번 {r["l6"][i]:,.0f}')


if __name__ == '__main__':
    main()
