import json, math
from datetime import date, timedelta

base = r'C:\Users\Administrator\Desktop\dsh_policy\auto-policy-plugin\data'
d = json.load(open(base + r'\policies.json', encoding='utf-8'))
ps = d['policies']
P = []
out = P.append

LEVEL_FACTORS = {0: 0.5, 1: 1.0, 2: 0.8, 3: 0.5}
TOOL_WEIGHTS = {'补贴': 1.2, '税收': 1.1, '以旧换新': 1.0, '基建': 0.9, '标准': 1.0,
                '路权': 0.7, '贸易': 0.8, '双积分': 0.8, '规划': 0.6}


def tool_weight(p):
    t = p.get('toolTypes') or []
    if not t:
        return 1.0
    return sum(TOOL_WEIGHTS.get(x, 1.0) for x in t) / len(t)


def psi(as_of, level_max=2):
    raw = 0
    by_tool = {}
    for p in ps:
        if p['level'] > level_max:
            continue
        try:
            pd = date.fromisoformat(p['publishDate'][:10])
        except Exception:
            continue
        if pd > as_of:
            continue
        days = max(0, (as_of - pd).days)
        f = math.exp(-days / 90)
        w = tool_weight(p) * LEVEL_FACTORS[p['level']] * f
        raw += w
        tools = p.get('toolTypes') or ['未分类']
        for t in tools:
            by_tool[t] = by_tool.get(t, 0) + w / len(tools)
    return 100 * (1 - math.exp(-raw / 18)), raw, by_tool


out('### 湖南省政策（level=2）')
for p in ps:
    if p['level'] == 2:
        out(f"{p['id']} | {p['publishDate']} | {p.get('docNo')} | {p['title']} | tools={p.get('toolTypes')} | issuer={p.get('issuer')}")

out('\n### 国家级重点政策（2025-01 起，工具含 补贴/税收/以旧换新/标准/贸易）')
for p in ps:
    if p['level'] == 1 and p['publishDate'] >= '2025-01-01':
        tools = p.get('toolTypes') or []
        if any(t in tools for t in ('补贴', '税收', '以旧换新', '标准', '贸易')):
            out(f"{p['id']} | {p['publishDate']} | {p.get('docNo')} | {p['title']} | tools={tools}")

out('\n### 关键词命中：维修/售后/三电/二手车/出口/报废/经销商')
for p in ps:
    txt = (p['title'] or '') + (p.get('summary') or '')
    for kw in ('维修', '售后', '三电', '二手车', '报废', '经销商', '出口'):
        if kw in txt and p['level'] <= 2:
            out(f"[{kw}] {p['id']} | {p['publishDate']} | {p['title'][:80]}")
            break

out('\n### PSI 月度（level<=2，月底口径）')
for m in range(1, 12):
    as_of = date(2026, m, 28) if m != 2 else date(2026, 2, 28)
    v, raw, bt = psi(as_of)
    top = sorted(bt.items(), key=lambda x: -x[1])[:4]
    out(f"2026-{m:02d} psi={v:.1f} raw={raw:.1f} top={[ (k, round(x,1)) for k,x in top]}")

out('\n### 主工具结构（2026年以来发布、level<=2）')
PRI = ['补贴', '税收', '以旧换新', '基建', '标准', '路权', '贸易', '双积分', '规划']
cnt = {}
for p in ps:
    if p['level'] > 2 or p['publishDate'] < '2026-01-01':
        continue
    tools = p.get('toolTypes') or []
    main = next((c for c in PRI if c in tools), tools[0] if tools else '其他')
    cnt[main] = cnt.get(main, 0) + 1
out(json.dumps(cnt, ensure_ascii=False, sort_keys=True))
out('2026 policies total level<=2: %d' % sum(cnt.values()))

# overseas tariffs
ov = json.load(open(base + r'\overseas.json', encoding='utf-8'))
out('\n### 关税/税费')
out(json.dumps(ov['tariffs'], ensure_ascii=False, indent=1))
out('\n### 海外市场')
out(json.dumps(ov['markets'], ensure_ascii=False, indent=1)[:4000])

os_ = json.load(open(base + r'\overseas-sales.json', encoding='utf-8'))
out('\n### 海外分市场销量')
out(json.dumps(os_['markets'], ensure_ascii=False, indent=1)[:7000])
out('\n### totals / companyOverseas')
out(json.dumps(os_['totals'], ensure_ascii=False))
out(json.dumps(os_['companyOverseas'], ensure_ascii=False, indent=1)[:2000])

ms = json.load(open(base + r'\market-snapshot.json', encoding='utf-8'))
out('\n### 行情')
out(json.dumps(ms['summary'], ensure_ascii=False))
for it in ms['items']:
    out(json.dumps(it, ensure_ascii=False))

fi = json.load(open(base + r'\financials.json', encoding='utf-8'))
out('\n### 财报摘要')
for c in fi['companies']:
    row = f"{c['name']}({c['code']},{c['market']},{c['currency']}) "
    for p in c['periods'][:3]:
        row += f" | {p['reportDate']} rev={p.get('revenue')} np={p.get('netProfit')} gm={p.get('grossMargin')}"
    out(row)

lk = json.load(open(base + r'\linkage.json', encoding='utf-8'))
out('\n### linkage')
out(json.dumps(lk, ensure_ascii=False, indent=1))

with open(r'C:\Users\Administrator\Desktop\dsh_policy\work\probe2.txt', 'w', encoding='utf-8') as f:
    f.write('\n'.join(P))
print('ok', len(P))

