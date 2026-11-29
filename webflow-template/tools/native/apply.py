"""Apply moves.json to a build: strip moved declarations from the hosted CSS, add them to native styles. Writes OUT/ like a build dir."""
import json, re, sys, shutil, os
B, OUT = sys.argv[1], sys.argv[2]
code = open('/home/claude/tp/wf/convert.py').read(); ns = {'re': re}
exec(code[code.index('def parse'):code.index('SINGLE =')], ns); parse = ns['parse']
exec(open('rules.py').read().split('hosted = flatten')[0].split('parse = ns')[1].split('\n', 1)[1], ns)
split_decls = ns['split_decls']
moves = json.load(open('moves.json'))['moves']
sections = json.load(open(f'{B}/sections.json'))
# existing native longhands per class (to avoid silently overriding a native decl that originally won)
probe_existing = {}
for s in sections:
    for m in re.finditer(r'\.([\w-]+)\{([^}]*)\}', s['css']):
        probe_existing.setdefault(m.group(1), set()).update(d.split(':', 1)[0].strip() for d in split_decls(m.group(2)) if ':' in d)
LH_FAMILY = lambda p: re.sub(r'-(top|right|bottom|left)(-(left|right))?', '', p)
keep = []
for mv in moves:
    clash = any(LH_FAMILY(l) in {LH_FAMILY(e) for e in probe_existing.get(c, set())} for c in mv['classes'] for l in mv['longhands'])
    if clash and all(tuple(s) == (0, 1, 0) for s in mv['spec']):
        continue  # same specificity as an existing native decl: leave hosted, order is unknown
    keep.append(mv)
moved = {(m['rid'], m['di']) for m in keep}
# rebuild hosted CSS without moved declarations
items = parse(open(f'{B}/guidelines.css').read())
counter = [0]
def emit(lst):
    out = []
    for it in lst:
        if it[0] == 'group':
            inner = emit(it[2])
            if inner: out.append(it[1] + '{' + ''.join(inner) + '}')
        elif it[0] == 'rule':
            rid = counter[0]; counter[0] += 1
            ds = [d for i, d in enumerate(split_decls(it[2])) if (rid, i) not in moved]
            if ds: out.append(it[1].strip() + '{' + ';'.join(ds) + '}')
        else:
            counter[0] += 1; out.append(it[1] + '{' + it[2] + '}')
    return out
hosted = ''.join(emit(items))
# native additions per class, lowest priority first so the strongest original rule wins last
add = {}
for m in sorted(keep, key=lambda m: (max(map(tuple, m['spec'])), m['order'])):
    for c in m['classes']:
        add.setdefault(c, []).append(m['longhands'])
native_add = {c: {k: v for lh in lst for k, v in lh.items()} for c, lst in add.items()}
os.makedirs(OUT, exist_ok=True)
for f in os.listdir(B):
    if os.path.isfile(f'{B}/{f}'): shutil.copy(f'{B}/{f}', f'{OUT}/{f}')
open(f'{OUT}/guidelines.css', 'w').write(hosted)
extra = ''.join('.' + c + '{' + ';'.join(f'{k}:{v}' for k, v in d.items()) + '}' for c, d in native_add.items())
sections[-1]['css'] += extra   # harness concatenates all section CSS as the native sheet
json.dump(sections, open(f'{OUT}/sections.json', 'w'))
json.dump(native_add, open(f'{OUT}/native_add.json', 'w'), indent=1)
print('moved decls', len(keep), 'of', len(moves), '| classes', len(native_add), '| hosted', len(open(f'{B}/guidelines.css').read()), '->', len(hosted))
