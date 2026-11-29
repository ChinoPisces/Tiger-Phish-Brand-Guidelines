import asyncio, json, sys
from playwright.async_api import async_playwright
data = json.load(open('rules.json'))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width': 1440, 'height': 900})
        await pg.goto('http://localhost:8765/tigerphish/guidelines/wf.html', wait_until='networkidle'); await pg.wait_for_timeout(2000)
        r = await pg.evaluate(open('analyze.js').read(), data)
        await b.close()
    json.dump(r, open('moves.json', 'w'), indent=1)
    print('hosted decls', r['totalHostedDecls'], 'movable', r['movable'], 'rounds', r['rounds'])
    from collections import Counter
    print(Counter(c for m in r['moves'] for c in m['classes']).most_common(15))
asyncio.run(main())
