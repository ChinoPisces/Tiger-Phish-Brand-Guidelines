import asyncio, json
from playwright.async_api import async_playwright
m = json.load(open('moves.json'))
JS = """(decls) => { const p = document.createElement('div'); return decls.map(d => { const i = d.indexOf(':'); const prop = d.slice(0, i).trim(), val = d.slice(i + 1).trim(); p.style.cssText = ''; p.style.setProperty(prop, val); const out = {}; for (let k = 0; k < p.style.length; k++) out[p.style[k]] = p.style.getPropertyValue(p.style[k]); return out; }); }"""
async def main():
    async with async_playwright() as pw:
        b = await pw.chromium.launch(); pg = await b.new_page(); await pg.goto('about:blank')
        res = await pg.evaluate(JS, [x['decl'] for x in m['moves']]); await b.close()
    ok, bad = [], []
    for x, lh in zip(m['moves'], res):
        prop, val = x['decl'].split(':', 1)
        SIMPLE = {'border-radius': ['border-top-left-radius','border-top-right-radius','border-bottom-right-radius','border-bottom-left-radius'],
                  'padding': ['padding-top','padding-right','padding-bottom','padding-left'], 'margin': ['margin-top','margin-right','margin-bottom','margin-left']}
        if prop.strip() in SIMPLE and len(val.split()) == 1 and 'var(' in val:
            lh = {k: val.strip() for k in SIMPLE[prop.strip()]}
        if lh and all(v.strip() for v in lh.values()):
            x['longhands'] = lh; ok.append(x)
        else:
            bad.append(x['decl'])
    m['moves'] = ok
    json.dump(m, open('moves.json', 'w'), indent=1)
    print('expandable', len(ok), 'kept hosted (unresolvable shorthand):', len(bad)); print(bad[:10])
asyncio.run(main())
