"""Parse build CSS into rule records the browser analysis can match against the DOM."""
import json, re, sys
B = sys.argv[1]
code = open('/home/claude/tp/wf/convert.py').read()
ns = {'re': re}
exec(code[code.index('def parse'):code.index('SINGLE =')], ns)
parse = ns['parse']

def split_decls(body):
    out, depth, cur = [], 0, ''
    for ch in body:
        if ch == '(':
            depth += 1
        elif ch == ')':
            depth -= 1
        if ch == ';' and depth == 0:
            if cur.strip(): out.append(cur.strip())
            cur = ''
        else:
            cur += ch
    if cur.strip(): out.append(cur.strip())
    return out

def flatten(items, media, out, path):
    for i, it in enumerate(items):
        if it[0] == 'group':
            flatten(it[2], (media + ' and ' if media else '') + it[1], out, path + [i])
        elif it[0] == 'rule':
            out.append({'id': len(out), 'path': path + [i], 'media': media, 'sel': it[1].strip(),
                        'decls': split_decls(it[2])})
        else:
            out.append({'id': len(out), 'path': path + [i], 'media': media or '@', 'sel': it[1], 'decls': [], 'raw': True})
    return out

hosted = flatten(parse(open(f'{B}/guidelines.css').read()), '', [], [])
sections = json.load(open(f'{B}/sections.json'))
native = flatten(parse(''.join(s['css'] for s in sections)), '', [], [])
static_classes = sorted({c for s in sections for c in re.findall(r'class="([^"]+)"', s['html']) for c in c.split()})
json.dump({'hosted': hosted, 'native': native, 'static': static_classes}, open('rules.json', 'w'))
print(len(hosted), 'hosted rules;', len(native), 'native rules;', len(static_classes), 'static classes')
