import json, os, sys

base = r'C:\Users\Administrator\Desktop\dsh_policy\auto-policy-plugin\data'
out = []
P = out.append


def load(f):
    with open(os.path.join(base, f), encoding='utf-8') as fh:
        return json.load(fh)


# sales
d = load('sales.json')
P('## sales.dataset'); P(json.dumps(d['dataset'], ensure_ascii=False, indent=1))
P('## sales.monthly')
for m in d['monthly']:
    P(json.dumps(m, ensure_ascii=False))
P('## brandMonthly brands: ' + ','.join(d['brandMonthly'].keys()))
b = list(d['brandMonthly'].keys())[0]
P('## sample brand series ' + b); P(json.dumps(d['brandMonthly'][b][:2], ensure_ascii=False))
P('## brands(2026-10) top'); P(json.dumps(d['brands']['2026-10'], ensure_ascii=False)[:1500])
P('## modelMonthly sample'); k = list(d['modelMonthly'].keys())[0]
P(json.dumps(d['modelMonthly'][k][:2], ensure_ascii=False))

# chery
c = load('chery-official.json')
P('\n## chery source=' + c['source'] + ' note=' + str(c.get('note')))
P(json.dumps(c['months'][-3:], ensure_ascii=False))
for m in c['months']:
    P(json.dumps(m, ensure_ascii=False))

# financials
f = load('financials.json')
P('\n## financials source=' + f['source'] + ' note=' + str(f.get('note')))
P(json.dumps(f['companies'][0], ensure_ascii=False)[:2500])

# overseas sales
o = load('overseas-sales.json')
P('\n## overseas-sales dataset'); P(json.dumps(o['dataset'], ensure_ascii=False, indent=1))
P(json.dumps(o['markets'], ensure_ascii=False, indent=1)[:6000])
P('## companyOverseas'); P(json.dumps(o['companyOverseas'], ensure_ascii=False, indent=1)[:2500])
P('## totals'); P(json.dumps(o['totals'], ensure_ascii=False))
P('## gaps'); P(json.dumps(o['gaps'], ensure_ascii=False)[:1500])

# overseas / tariffs
ov = load('overseas.json')
P('\n## overseas.tariffs'); P(json.dumps(ov['tariffs'], ensure_ascii=False, indent=1))
P('## overseas.markets'); P(json.dumps(ov['markets'], ensure_ascii=False, indent=1))

# market snapshot
ms = load('market-snapshot.json')
P('\n## market-snapshot summary'); P(json.dumps(ms['summary'], ensure_ascii=False))
P(json.dumps(ms['items'][0], ensure_ascii=False))

# linkage
lk = load('linkage.json')
P('\n## linkage'); P(json.dumps(lk, ensure_ascii=False, indent=1)[:2500])

# policies meta
pl = load('policies.json')
P('\n## policies dataset'); P(json.dumps(pl['dataset'], ensure_ascii=False, indent=1))
P(json.dumps(pl['policies'][0], ensure_ascii=False)[:1200])

# factories
fa = load('overseas-factories.json')
P('\n## overseas factories'); P(json.dumps(fa['factories'][:3], ensure_ascii=False, indent=1))

with open(r'C:\Users\Administrator\Desktop\dsh_policy\work\data_summary.txt', 'w', encoding='utf-8') as fh:
    fh.write('\n'.join(out))
print('ok', len(out))