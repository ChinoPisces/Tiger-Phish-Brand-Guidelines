"""Assemble a local stand-in for the Webflow page (native CSS + hosted CSS + head vars + JS) to compare with the original."""
import json, re, sys
from bs4 import BeautifulSoup
B = sys.argv[1]; OUTF = sys.argv[2]
sections = json.load(open(f"{B}/sections.json"))
content = json.load(open(f"{B}/content.json"))
native = "".join(s["css"] for s in sections)
hosted = open(f"{B}/guidelines.css").read()
js = open(f"{B}/guidelines.js").read()
body = BeautifulSoup(sections[0]["html"] + "<script>" + open("boot.js").read() + "</script>" + open(f"{B}/full_body.html").read(), "html.parser")
ASSET = "/tigerphish/guidelines/assets/"
imgs = content["images"]
for lk in ["side", "vertical", "wide"]:
    for v in ["light", "original", "outlined"]:
        imgs[f"{lk}-{v}"] = f"tiger-fish-{'side-stacked' if lk=='side' else lk}-{v}.png"
for img in body.find_all("img"):
    f = img.get("data-bind-image")
    img["src"] = ASSET + imgs[f]
DATA = {"name": "Tiger Phish", "ink-name": "Navy", "accent-name": "Yellow", "secondary-1-name": "Sea glass",
        "secondary-2-name": "Coral", "secondary-3-name": "Current blue", "heading-font": "Bricolage Grotesque",
        "body-font": "Manrope",
        "tagline":"Instinct with evidence.","edition":"Working edition · November 24, 2026","audience":"Founders and marketing leads.","creative-direction":"Instinct with evidence.","ink-color":"#001D41","accent-color":"#FFB600","secondary-1-color":"#91D8CC","secondary-2-color":"#F46B45","secondary-3-color":"#5B82C4","mist-color":"#EDF2F7","hero-crops": "monogram=vertical-original:0 0 831 1043; tiger=wide-original:171 140 1282 473; phish=wide-original:2066 140 1356 473; chinese=wide-original:0 146 151 462"}
import os
DATA["template-copy"] = open(os.environ["TCOPY"]).read() if os.environ.get("TCOPY") else ""
for el in body.select("[data-brand-source]"):
    v = DATA[el["data-brand-source"]]
    el.clear()
    for i, part in enumerate(v.split("\n")):
        if i: el.append(body.new_tag("br"))
        el.append(part)
html = str(body)
vars_ = (":root{--brand-ink:#001D41;--brand-accent:#FFB600;--brand-sec-1:#91D8CC;--brand-sec-2:#F46B45;"
         "--brand-sec-3:#5B82C4;--brand-mist:#EDF2F7}")
page = f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<script>if(!matchMedia('(prefers-reduced-motion:reduce)').matches)document.documentElement.classList.add('intro-active');</script>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@400;500;700&family=Manrope:wght@400;500;700&display=swap" rel="stylesheet">
<style>{native}</style><style>{hosted}</style></head><body>{html}<script>{js}</script></body></html>"""
open(OUTF, "w").write(page)
print(len(page))
