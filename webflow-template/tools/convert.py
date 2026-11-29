"""Convert the approved Tiger Phish guidelines page into a Webflow CMS template.

Outputs (in ./build):
  sections.json   ordered WHTML fragments [{label, parent, html, css}] for data_whtml_builder
  bindings.json   elements to bind to CMS fields after insertion (located by data-bind-* markers)
  guidelines.css  hosted stylesheet: everything Webflow classes can't express
  guidelines.js   hosted behaviour script (motion, controls, brand tokens)
  head.html       page <head> code for the template (early script, fonts, brand variables, stylesheet)
"""
import json, os, re, sys
from bs4 import BeautifulSoup, NavigableString, Comment

SRC = sys.argv[1]
OUT = sys.argv[2]
CSS_URL = sys.argv[3] if len(sys.argv) > 3 else "guidelines.css"
os.makedirs(OUT, exist_ok=True)
P = "bgl-"

src = open(SRC, encoding="utf-8").read()
css = re.search(r"<style[^>]*>(.*?)</style>", src, re.S).group(1)
js = re.findall(r"<script[^>]*>(.*?)</script>", src, re.S)[1]
soup = BeautifulSoup(src, "html.parser")
body = soup.body
for s in body.find_all("script"):
    s.decompose()

# ---------------------------------------------------------------- classes
classes = set()
first_only = {}  # class -> True if it only ever appears first in a class list
for el in body.find_all(True):
    cl = el.get("class") or []
    for i, c in enumerate(cl):
        classes.add(c)
        first_only[c] = first_only.get(c, True) and i == 0
CLS = sorted(classes, key=len, reverse=True)
cls_re = re.compile(r"\.(" + "|".join(re.escape(c) for c in CLS) + r")(?![\w-])")


def rn_sel(sel):
    sel = cls_re.sub(lambda m: "." + P + m.group(1), sel)
    sel = re.sub(r"(?<![\w.#-])button(?![\w-])", "[data-btn]", sel)
    return sel


# ---------------------------------------------------------------- brand tokens
COLOR_MAP = {
    "#001D41": "var(--brand-ink)",
    "#EDF2F7": "var(--brand-mist)",
    "#FFB600": "var(--brand-accent)",
    "#91D8CC": "var(--brand-sec-1)",
    "#F46B45": "var(--brand-sec-2)",
    "#5B82C4": "var(--brand-sec-3)",
    "#495D73": "var(--brand-ink-muted)",
    "#123858": "var(--brand-ink-raised)",
}


def alpha_var(base, aa):
    pct = round(int(aa, 16) / 255 * 100)
    return f"color-mix(in srgb,{base} {pct}%,transparent)"


def recolor(v):
    def rep(m):
        h = m.group(0).upper()
        if len(h) == 9 and h[:7] in COLOR_MAP:
            return alpha_var(COLOR_MAP[h[:7]], h[7:])
        return COLOR_MAP.get(h, m.group(0))
    return re.sub(r"#[0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?\b", rep, v)


def refont(v):
    v = re.sub(r"""["']?Bricolage Grotesque["']?""", "var(--brand-font-head)", v)
    v = re.sub(r"""["']?Manrope["']?""", "var(--brand-font-body)", v)
    return v


# ---------------------------------------------------------------- CSS
def parse(css):
    out, pos = [], 0
    while True:
        j = css.find("{", pos)
        if j < 0:
            break
        sel = css[pos:j].strip()
        bare = re.sub(r"/\*.*?\*/", "", sel, flags=re.S).strip()
        if bare.startswith("@"):  # an at-rule, even when a comment precedes it
            sel = bare
            d, k = 1, j + 1
            while d:
                d += {"{": 1, "}": -1}.get(css[k], 0)
                k += 1
            inner = css[j + 1:k - 1]
            if sel.startswith("@media") or sel.startswith("@supports"):
                out.append(("group", sel, parse(inner)))
            else:
                out.append(("raw", sel, inner))
            pos = k
            continue
        k = css.find("}", j)
        out.append(("rule", sel, css[j + 1:k]))
        pos = k + 1
    return out


SINGLE = re.compile(r"^\.[\w-]+$")
native_rules = {}   # class -> declarations (top level only)
hosted = []


def decl_fix(b):
    return refont(recolor(b))


def emit(items, depth=0):
    o = []
    for it in items:
        if it[0] == "group":
            o.append(it[1] + "{" + "".join(emit(it[2], depth + 1)) + "}")
        elif it[0] == "raw":
            o.append(it[1] + "{" + decl_fix(it[2]) + "}")
        else:
            o.append(rn_sel(it[1]) + "{" + decl_fix(it[2]) + "}")
    return o


# Webflow refuses a few declarations; keep those in the hosted file.
NATIVE_UNSAFE = re.compile(r"((?:^|;)\s*--|@|!important|color-mix|\bcontainer|inset\s*:|var\(--arrival|env\()")


def props(body):
    return {d.split(":", 1)[0].strip().lower() for d in body.split(";") if ":" in d}


def overlap(a, b):
    for x in a:
        for y in b:
            if x == y or x.startswith(y + "-") or y.startswith(x + "-"):
                return True
    return False


items = parse(css)
# candidates: top-level rules made only of single classes
cand = set()
for idx, it in enumerate(items):
    if it[0] == "rule":
        sels = [s.strip() for s in it[1].split(",")]
        if all(SINGLE.match(s) for s in sels):
            names = [s[1:] for s in sels]
            if all(n in classes and first_only[n] for n in names) and not NATIVE_UNSAFE.search(it[2]):
                cand.add(idx)


def same_spec_rules():
    """(class, props, idx) for every rule whose selector list contains a bare .class (any media)."""
    out = []
    def walk(lst, top):
        for idx, it in enumerate(lst):
            if it[0] == "group":
                walk(it[2], None)
            elif it[0] == "rule":
                for s in it[1].split(","):
                    s = s.strip()
                    if SINGLE.match(s):
                        out.append((s[1:], props(it[2]), idx if top is not None else None))
    walk(items, True)
    return out


ssr = same_spec_rules()
changed = True
while changed:  # a native rule must not share properties with any hosted rule of the same specificity
    changed = False
    for idx in sorted(cand):
        it = items[idx]
        names = [s.strip()[1:] for s in it[1].split(",")]
        pr = props(it[2])
        for (c, p2, j) in ssr:
            if c in names and j != idx and (j is None or j not in cand) and overlap(pr, p2):
                cand.discard(idx); changed = True
                break
for idx, it in enumerate(items):
    if idx in cand:
        for n in [s.strip()[1:] for s in it[1].split(",")]:
            native_rules.setdefault(P + n, []).append(decl_fix(it[2]).strip().rstrip(";"))
    else:
        hosted.append(it)
hosted_css = "".join(emit(hosted)) + ".bgl-usage-size-art figure:first-child img{width:48px!important;height:auto}.bgl-usage-size-art figure:nth-child(2) img{width:64px!important;height:auto}.bgl-voice-guidance ul{padding-left:20px;max-width:730px}.bgl-voice-guidance li{margin:10px 0}" + ".w-richtext:before,.w-richtext:after{content:none}.w-richtext ul,.w-richtext ol{overflow:visible}" + "main ul{list-style-type:disc!important;list-style-position:outside!important;padding-inline-start:20px!important}main ul>li{text-align:start!important}"

# ---------------------------------------------------------------- HTML transforms
TOKENS = [
    ("Tiger Phish", "name", None),
    ("Bricolage Grotesque", "heading-font", None),
    ("Manrope", "body-font", None),
    ("Current blue", "secondary-3-name", None), ("current blue", "secondary-3-name", "lower"),
    ("Sea glass", "secondary-1-name", None), ("sea glass", "secondary-1-name", "lower"),
    ("Coral", "secondary-2-name", None), ("coral", "secondary-2-name", "lower"),
    ("Yellow", "accent-name", None), ("yellow", "accent-name", "lower"),
    ("Navy", "ink-name", None), ("navy", "ink-name", "lower"),
]
tok_re = re.compile("|".join(re.escape(t[0]) for t in TOKENS))
tok_map = {t[0]: t for t in TOKENS}
SKIP_TOKEN_PARENTS = {"code", "style"}


def tokenize(root):
    for node in list(root.find_all(string=True)):
        if isinstance(node, Comment) or node.parent.name in SKIP_TOKEN_PARENTS:
            continue
        if node.parent.get("data-brand"):
            continue
        txt = str(node)
        if not tok_re.search(txt):
            continue
        frag, last = [], 0
        for m in tok_re.finditer(txt):
            frag.append(NavigableString(txt[last:m.start()]))
            _, key, case = tok_map[m.group(0)]
            sp = soup.new_tag("span")
            sp["data-brand"] = key
            if case:
                sp["data-case"] = case
            sp.string = m.group(0)
            frag.append(sp)
            last = m.end()
        frag.append(NavigableString(txt[last:]))
        for f in frag:
            node.insert_before(f)
        node.extract()


HEX_ROLE = {"#FFB600": "accent", "#001D41": "ink", "#91D8CC": "secondary-1", "#F46B45": "secondary-2",
            "#5B82C4": "secondary-3", "#EDF2F7": "mist"}

# rich text blocks bound to CMS: replace content with a bind marker
def rich_block(el, field, keep_heading=True):
    kids = [c for c in el.find_all(recursive=False)]
    head = kids[0] if keep_heading and kids and kids[0].name in ("h3", "h4") else None
    html = "".join(str(c) for c in kids if c is not head)
    for c in kids:
        if c is not head:
            c.extract()
    rt = soup.new_tag("div")
    rt["data-bind-rich"] = field
    rt.append(BeautifulSoup(html, "html.parser"))
    el.append(rt)
    return html


rich_values = {}
about_p = body.select_one(".about-reading > p")
rich_values["about"] = str(about_p)
rt = soup.new_tag("div"); rt["data-bind-rich"] = "about"; rt.append(BeautifulSoup(str(about_p), "html.parser"))
about_p.replace_with(rt)
rich_values["naming"] = rich_block(body.select_one(".brand-naming"), "naming")
rich_values["voice"] = rich_block(body.select_one(".voice-guidance"), "voice")
cu = body.select_one(".color-use")
ps = cu.find_all("p", recursive=False)
rich_values["color-notes"] = "".join(str(p) for p in ps[:2])
rt = soup.new_tag("div"); rt["data-bind-rich"] = "color-notes"; rt.append(BeautifulSoup(rich_values["color-notes"], "html.parser"))
ps[0].insert_before(rt); ps[0].extract(); ps[1].extract()
# secondary colors intro + closing note
colors = body.select_one("#colors")
sec_h = [h for h in colors.find_all("h3") if "Secondary" in h.get_text()][0]
sec_intro = sec_h.find_next_sibling("p")
rich_values["secondary-intro"] = str(sec_intro)
rt = soup.new_tag("div"); rt["data-bind-rich"] = "secondary-intro"; rt.append(BeautifulSoup(str(sec_intro), "html.parser")); sec_intro.replace_with(rt)
sec_close = colors.find_all("p", recursive=False)[-1]
rich_values["secondary-notes"] = str(sec_close)
rt = soup.new_tag("div"); rt["data-bind-rich"] = "secondary-notes"; rt.append(BeautifulSoup(str(sec_close), "html.parser")); sec_close.replace_with(rt)
typo = body.select_one("#typography")
tp = typo.find("p", recursive=False)
rich_values["type-notes"] = str(tp)
rt = soup.new_tag("div"); rt["data-bind-rich"] = "type-notes"; rt.append(BeautifulSoup(str(tp), "html.parser")); tp.replace_with(rt)
rich_values["wordmark-note"] = rich_block(body.select_one(".wordmark-note"), "wordmark-note")

# plain text bindings
body.select_one(".stamp")["data-brand"] = "edition"
body.select_one(".header-slogan")["data-brand"] = "tagline"
dds = body.select(".facts dd")
dds[0]["data-brand"] = "audience"
dds[1]["data-brand"] = "creative-direction"

# swatch hex / rgb / copy
for code in body.find_all("code"):
    h = code.get_text().strip().upper()
    if h in HEX_ROLE:
        code["data-swatch-hex"] = HEX_ROLE[h]
for p in body.find_all("p", class_="meta"):
    if p.get_text().startswith("RGB "):
        prev = p.find_previous("code")
        if prev and prev.get("data-swatch-hex"):
            p["data-swatch-rgb"] = prev["data-swatch-hex"]

# images -> CMS fields
IMG_FIELD = {
    "tiger-fish-full-color-owner-v8.png": "monogram-full-color",
    "tiger-fish-two-color-owner-v9.png": "monogram-two-color",
    "tiger-fish-blue-owner-v9.png": "monogram-one-color",
    "tiger-fish-black-white-owner-v9.png": "monogram-black-white",
    "tiger-fish-side-stacked-outlined.png": "side-outlined",
    "tiger-fish-vertical-outlined.png": "vertical-outlined",
    "tiger-fish-wide-outlined.png": "wide-outlined",
}
for n in ["stretched", "recolored", "rearranged", "retyped", "effects", "rotated", "busy-background",
          "wrong-lettering", "crowded", "too-small", "cropped"]:
    IMG_FIELD[f"logo-misuse/{n}.png"] = "misuse-" + n
for n in ["data", "brand-infrastructure", "advertising", "illustration", "web-design"]:
    IMG_FIELD[f"tiger-fish-art-{n}.png"] = "art-" + n
img_urls = {}
for img in body.find_all("img"):
    key = img["src"].split("/assets/")[1]
    field = IMG_FIELD[key]
    img_urls[field] = key
    img["data-bind-image"] = field
    del img["src"]
    img["loading"] = "eager" if field.startswith(("monogram", "side", "vertical", "wide")) else "lazy"
# downloads: hrefs filled by script from the bound images
for a in body.find_all("a", href=re.compile(r"/assets/")):
    key = a["href"].split("/assets/")[1]
    lock = re.match(r"tiger-fish-(side-stacked|vertical|wide)-(light|original|outlined)\.png", key)
    if lock:
        a["data-asset"] = ("side" if lock.group(1) == "side-stacked" else lock.group(1)) + "-" + lock.group(2)
    else:
        a["data-asset"] = IMG_FIELD[key]
    a["href"] = "#"
    if a.has_attr("download"):
        a["download"] = ""
# lockup img keys
for img in body.select("img[data-lockup]"):
    img["data-lockup"] = {"side-stacked": "side"}.get(img["data-lockup"], img["data-lockup"])

# hero morph svgs -> image hrefs set by script
for im in body.select(".hero-lockup image"):
    im["href"] = ""
for svg in body.select(".hero-lockup svg"):
    svg["data-morph-svg"] = ""

# font links
for a in body.select(".font-links a"):
    a["data-font-link"] = "heading-font" if "Bricolage" in a["href"] else "body-font"
    a["href"] = "#"

# inline styles -> classes (hosted, important = inline priority)
inline_css, inline_n = [], 0
style_classes = {}
for el in body.find_all(style=True):
    st = el["style"].strip().rstrip(";")
    if st not in style_classes:
        inline_n += 1
        style_classes[st] = f"{P}u{inline_n}"
        decls = ";".join(d.strip() + " !important" for d in decl_fix(st).split(";") if d.strip())
        inline_css.append(f".{style_classes[st]}{{{decls}}}")
    el["class"] = (el.get("class") or []) + [style_classes[st].replace(P, "", 1)]
    classes.add(style_classes[st].replace(P, "", 1))
    del el["style"]

# buttons -> links Webflow keeps as Link elements
for b in body.find_all("button"):
    b.name = "a"
    if b.has_attr("type"):
        del b["type"]
    b["href"] = "#"
    b["role"] = "button"
    b["data-btn"] = ""
    if b.has_attr("data-copy"):
        role = HEX_ROLE.get(b["data-copy"].upper())
        if role:
            b["data-copy-var"] = role

tokenize(body)
# footer: keep only brand-neutral wording plus the name token
foot = body.find("footer")

# rename classes
for el in body.find_all(True):
    if el.get("class"):
        el["class"] = [P + c for c in el["class"]]

# Webflow strips classes from <br>: target each classed <br> through its parent's class instead.
_br_fix = ""
for _m in re.finditer(r'<(\w+) class="([^"]+)"[^>]*>(?:(?!</\1>).)*?<br class="([^"]+)"', src, re.S):
    _parent = "bgl-" + _m.group(2).split()[0]; _br = "bgl-" + _m.group(3).split()[0]
    hosted_css = re.sub(r"\." + re.escape(_br) + r"(?![\w-])", "." + _parent + ">br", hosted_css)
    for _rule in re.findall(r"(?:^|\})[ \t]*\." + re.escape(_m.group(3).split()[0]) + r"\s*\{([^}]*)\}", src, re.M):
        _br_fix += "." + _parent + ">br{" + _rule + "}"
    # Webflow drops whitespace-only text after the <br>; restore it before the next element.
    if re.search(r'<br class="' + re.escape(_m.group(3)) + r'"\s*/?>\s+<', src):
        _br_fix += "." + _parent + ">br+*::before{content:' '}"
# Webflow drops color-mix() values from native styles; repeat those declarations in the hosted file.
_native_fallback = ""
for _cls, _decls in native_rules.items():
    if "color-mix(" in ";".join(_decls):  # repeat the whole list so later overrides (e.g. border-top:0) still win
        _native_fallback += "." + _cls + "{" + ";".join(_decls) + "}"
hosted_css = ("html,body,p,h1,h2,h3,h4,h5,h6,a,ul,ol,li,blockquote,figure,figcaption,label,img,strong,b,em,small,hr,dl,dt,dd{all:revert;box-sizing:border-box}" + _br_fix + "a:where([data-btn]){text-decoration:none;color:inherit;cursor:pointer;display:inline-block;text-align:center}" + ":root{--brand-ink-muted:color-mix(in srgb,var(--brand-ink) 72%,#fff);--brand-ink-raised:color-mix(in srgb,var(--brand-ink) 89%,#fff)}" + _native_fallback + "".join(inline_css) + hosted_css)
# every class needs a native rule or Webflow drops it from Links/Images
NOOP = "outline-offset:0px"
for c in classes:
    native_rules.setdefault(P + c, [NOOP])

# brand-data block (hidden): bound texts + lockup variants
data = soup.new_tag("div")
data["class"] = [P + "brand-data"]
data["aria-hidden"] = "true"
native_rules[P + "brand-data"] = ["display:none"]
BRAND_TEXT = {"name": "name", "tagline": "tagline", "edition": "edition", "audience": "audience",
              "creative-direction": "creative-direction", "ink-name": "ink-name", "accent-name": "accent-name",
              "secondary-1-name": "secondary-1-name", "secondary-2-name": "secondary-2-name",
              "secondary-3-name": "secondary-3-name", "heading-font": "heading-font", "body-font": "body-font",
              "hero-crops": "hero-crops", "ink-color": "ink-color-2", "accent-color": "accent-color-2",
              "secondary-1-color": "secondary-1-color-2", "secondary-2-color": "secondary-2-color-2",
              "secondary-3-color": "secondary-3-color-2", "mist-color": "mist-color-2", "template-copy": "template-copy"}
for f, slug in BRAND_TEXT.items():
    d = soup.new_tag("p"); d["data-brand-source"] = f; d["data-bind-text"] = slug; d.string = f
    data.append(d)
for lk in ["side", "vertical", "wide"]:
    for v in ["light", "original", "outlined"]:
        im = soup.new_tag("img"); im["data-variant"] = f"{lk}-{v}"; im["data-bind-image"] = f"{lk}-{v}"
        im["alt"] = ""; im["loading"] = "eager"; data.append(im)
for f in ["monogram-full-color", "monogram-two-color", "monogram-one-color", "monogram-black-white"]:
    im = soup.new_tag("img"); im["data-variant"] = f; im["data-bind-image"] = f; im["alt"] = ""; im["loading"] = "eager"
    data.append(im)

# ---------------------------------------------------------------- fragments
def css_for(fragment_html):
    used = set(re.findall(r'class="([^"]*)"', fragment_html))
    names = set()
    for u in used:
        names.update(u.split())
    rules = []
    for n in sorted(names):
        if n in native_rules and not n in done:
            rules.append("." + n + "{" + ";".join(native_rules[n]) + "}")
            done.add(n)
    return "".join(rules)


done = set()
sections = []
open(f"{OUT}/full_body.html", "w").write(str(body))
for rtd in body.select("[data-bind-rich]"):
    rtd.clear()
children = [c for c in body.find_all(recursive=False)]
for c in children:
    if c.name == "main":
        shell = soup.new_tag("main")
        for k, v in c.attrs.items():
            shell[k] = v
        sections.append({"label": "main", "parent": "body", "html": str(shell), "css": css_for(str(shell))})
        for k in c.find_all(recursive=False):
            h = str(k)
            sections.append({"label": (k.get("id") or (k.get("class") or [k.name])[0]), "parent": "main", "html": h, "css": css_for(h)})
    else:
        h = str(c)
        sections.append({"label": c.name if c.name != "div" else (c.get("class") or ["div"])[0], "parent": "body", "html": h, "css": css_for(h)})
sections.insert(0, {"label": "brand-data", "parent": "body-prepend", "html": str(data), "css": css_for(str(data))})

json.dump(sections, open(f"{OUT}/sections.json", "w"), ensure_ascii=False, indent=1)
json.dump({"rich": rich_values, "images": img_urls}, open(f"{OUT}/content.json", "w"), ensure_ascii=False, indent=1)
open(f"{OUT}/guidelines.css", "w").write(hosted_css)

# ---------------------------------------------------------------- JS
lits = re.compile(r"""(['"`])((?:\\.|(?!\1).)*)\1""")


def fix_lit(m):
    q, s = m.group(1), m.group(2)
    # HTML built in script strings: rename known classes inside class="..."
    if 'class="' in s:
        s = re.sub(r'class="([^"]*)"', lambda mm: 'class="' + " ".join(P + c if c in CLS else c for c in mm.group(1).split()) + '"', s)
        m = type("M", (), {"group": lambda self, i, _q=q, _s=s: _q if i == 1 else _s})()
    looks_selector = re.search(r"(^|[\s,>(])\.[a-z]", s) or re.search(r"(^|[\s,>])button(\[|$|[\s,])", s)
    if not looks_selector:
        return q + s + q
    s2 = cls_re.sub(lambda mm: "." + P + mm.group(1), s)
    s2 = re.sub(r"(^|[\s,>])button(?![\w-])", r"\1[data-btn]", s2)
    return q + s2 + q


js2 = lits.sub(fix_lit, js)
js2 = js2.replace("'.morph-'", "'." + P + "morph-'")
# colors used by script -> brand variables
js2 = re.sub(r"'(#[0-9a-fA-F]{6,8})'", lambda m: "'" + recolor(m.group(1)) + "'", js2)
js2 = js2.replace("path.setAttribute('fill',color)", "path.style.fill=color")
# lockup preview: swap to the matching CMS variant instead of a built file name
js2 = re.sub(r"img\.src='/tigerphish/guidelines/assets/tiger-fish-'\+img\.dataset\.lockup\+'-'\+variant\+'\.png'",
             "bglSwap(img,img.dataset.lockup+'-'+variant)", js2)
assert "bglSwap" in js2, "lockup swap not patched"
prelude = open(os.path.join(os.path.dirname(__file__), "prelude.js")).read()
open(f"{OUT}/guidelines.js", "w").write(prelude + "\n" + js2)

print("sections", len(sections), "native classes", len(native_rules), "hosted css", len(hosted_css), "js", len(js2))
print("inline classes", inline_n)
