#!/usr/bin/env python3
"""Isolated DOM/CSS geometry replay, not a React/app or authenticated browser run."""
import os, re, json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2]
OUT=Path(os.environ.get('ADP_CAPTURE_DIR','/tmp/adp-relay-water-css')); OUT.mkdir(parents=True,exist_ok=True)
# Read all global authored style sheets in layout import order; utility declarations below
# are a minimal stand-in for the unbuilt Tailwind dialog classes. No network access.
layout=(ROOT/'app/layout.tsx').read_text()
styles='\n'.join((ROOT/'app'/name).read_text() for name in re.findall(r"import '\./([^']+\.css)'",layout))
styles=re.sub(r'@import[^;]+;','',styles)
base=(ROOT/'components/fitness/hydration.module.css').read_text()
markup='''<div class="one-root" data-screen="nutrition"><main>Nutrition</main></div><div style="position:fixed;inset:0;background:#0008"></div><div role="dialog" data-slot="dialog-content" data-hydration-sheet="true" class="sheet utility-dialog"><div class="handle"></div><button class="close">Close</button><div data-slot="dialog-header"><h2 data-slot="dialog-title">Add water</h2><p data-slot="dialog-description">2026-11-26 · 0 ml · Daily goal not set</p></div><div class="amounts"><button>+ 250 ml</button><button>+ 500 ml</button><button>+ 750 ml</button></div><details class="entries"><summary>Water entries · 0</summary><p>No water logged.</p></details></div>'''
# Use the exact old markup for the initial baseline.
oldmarkup=markup.replace(' data-hydration-sheet="true"','').replace('<details class="entries"><summary>Water entries · 0</summary><p>No water logged.</p></details>','<div class="entries"><h3>Water entries</h3><p>No water logged.</p></div>')
util='.utility-dialog{position:fixed;z-index:50;display:grid;width:100%;max-width:calc(100% - 2rem);gap:16px;padding:24px;border:1px solid;box-sizing:border-box} [data-slot="dialog-header"]{display:flex;flex-direction:column;gap:8px;text-align:center} [data-slot="dialog-title"]{font-size:18px;line-height:1;font-weight:600} [data-slot="dialog-description"]{font-size:14px} button{font:inherit} html,body{margin:0} .one-root{height:100vh;background:#111827}'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('ADP_CHROMIUM','/usr/bin/chromium'),headless=True)
    page=browser.new_page(viewport={'width':390,'height':844},device_scale_factor=1)
    page.route('**/*',lambda r:r.abort())
    def render(css,dom,name):
        page.set_content('<html class="dark"><body>'+dom+'</body></html>');page.add_style_tag(content=styles);page.add_style_tag(content=util);page.add_style_tag(content=css)
        result=page.locator('[role=dialog]').evaluate('''el=>{const rect=e=>{let r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}};let c=getComputedStyle(el);return {sheet:rect(el),presets:[...el.querySelectorAll('.amounts button')].map(rect),computed:{position:c.position,padding:c.padding,display:c.display,transform:c.transform,translate:c.translate,gap:c.gap,overflow:c.overflow}}}''')
        page.screenshot(path=str(OUT/(name+'.png'))); print(name,json.dumps(result));return result
    if len(sys.argv)>1: render(Path(sys.argv[1]).read_text(),oldmarkup,'before-css-fixture')
    result=render(base,markup,'after-css-fixture')
    assert abs(result['sheet']['x']-8)<1 and abs(result['sheet']['w']-374)<1
    assert abs(result['sheet']['h']-203)<=2, result
    assert all(abs(r['w']-102)<1 and abs(r['h']-44)<1 for r in result['presets']), result
    page.locator('summary').click(); assert page.locator('details').get_attribute('open') is not None
    print('PASS: CSS-only fixture geometry and native disclosure; not actual app.')
    browser.close()
