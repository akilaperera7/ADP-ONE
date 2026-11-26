#!/usr/bin/env python3
"""Isolated Chromium layout smoke; not an app screenshot or React test.
Run at the app root with ADP_PARENT set to the prior relay candidate commit.
"""
import os,re,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
PARENT=os.environ.get('ADP_PARENT','0a78e43bea67739c68a6ca49a3a1c2234f3efdc6')
OUT=Path(os.environ.get('ADP_CAPTURE_DIR','/tmp/adp-agent03-css'));OUT.mkdir(parents=True,exist_ok=True)
def css(path,before):
    s=subprocess.check_output(['git','show',PARENT+':'+path],text=True) if before else Path(path).read_text()
    return re.sub(r':global\(([^()]*)\)',r'\1',s)
# Real legacy rule is extracted, not a simulated fix.
legacy=Path('app/pearl-glass.css').read_text();assert '.progress-grid .body-progress{order:-1}' in legacy
legacy='@media(max-width:767px){'+re.search(r'\.progress-grid\{display:flex!important;flex-direction:column\}\.progress-grid \.body-progress\{order:-1\}',legacy)[0]+'}'
base='''*{box-sizing:border-box}body{margin:0;background:#161225;color:#f6f0ff;font:14px Arial}main{padding:16px 20px}h2,p{margin:0}button{color:inherit}header{height:65px}.fixture{font-size:11px;color:#c5b0e3;margin-bottom:12px}.panel,.progress-metrics>div,.dashboardPair,.fm-nutrition-dashboard,.one-food-meal-card{border:1px solid #64507e;background:#2a203a;border-radius:16px;padding:12px;margin-bottom:8px}.progress-metrics{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.progress-metrics strong{display:block}.heatmap-panel{height:110px}.progress-grid{display:grid;gap:10px}.strength-panel,.body-progress{min-height:180px}.muscle-panel{min-height:170px}.one-food-page{display:grid;gap:6px}.fm-nutrition-dashboard{height:230px}.dashboardPair{height:150px}.one-food-navigation{height:44px;padding:10px}.one-food-meal-card{height:85px}.one-food-list-title{margin:20px 0 11px}.one-food-page h2{font-size:28px}.fm-library-closed{display:none}'''
metrics='<div class="progress-metrics">'+''.join(f'<div><p>{k}</p><strong>{v}</strong><small>Fixture</small></div>' for k,v in [('Sessions',2),('Streak',1),('Records',2),('Volume','0.9 t')])+'</div>'
strength='<section class="panel strength-panel">Strength details</section>';body='<section class="panel body-progress">Body trend details</section>';muscle='<section class="panel muscle-panel muscle">Muscle distribution<div class="muscle-content"><div>Existing artwork slot</div><div>Chest · 2 sets</div></div></section>'
trend='<div class="overviewTrends"><button><span>Strength trend</span><strong>+25%</strong><span>Fixture values</span></button><button><span>Body weight</span><strong>79.5 kg</strong><span>Fixture values</span></button></div>'
def progress(before):return '<main class="progress"><p class="fixture">CSS fixture only — '+('before' if before else 'after')+'</p><header><h2>Progress</h2></header>'+metrics+'<section class="panel heatmap-panel">Training consistency</section>'+('' if before else trend)+'<div class="progress-grid">'+(strength+body+muscle if before else muscle+strength+body)+'</div></main>'
def diary(before):return '<main><p class="fixture">CSS fixture only — '+('before' if before else 'after')+'</p><section class="one-food-page '+('' if before else 'diaryMode')+'"><header><h2>Nutrition</h2></header><div class="fm-nutrition-dashboard">Energy and meals</div><div class="dashboardPair">Hydration and micronutrients</div><div class="fm-nutrition-dashboard">Food actions</div><div id="fm-food-library"><div class="one-food-navigation">Diary · Foods · Recipes</div><div class="diary">'+('' if before else '<button class="diaryBack">‹ Nutrition</button>')+'<div class="one-food-list-title diaryHeading"><h2>Food diary</h2></div><section class="diaryTotal"><strong>480 kcal</strong><p>Fixture totals</p></section><div class="one-food-meal-card">Breakfast</div><div class="one-food-meal-card">Lunch</div></div></div></section></main>'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('ADP_CHROMIUM','/usr/bin/chromium'),headless=True);page=browser.new_page(viewport={'width':390,'height':844},device_scale_factor=1)
    for before in [True,False]:
        state='before' if before else 'after';page.set_content('<style>'+base+legacy+css('components/fitness/training-relay.module.css',before)+'</style>'+progress(before))
        pos=lambda s:page.locator(s).bounding_box()['y']
        if before:assert pos('.body-progress')<pos('.strength-panel')<pos('.muscle-panel')
        else:assert pos('.progress-metrics')<pos('.overviewTrends')<pos('.muscle-panel')<pos('.strength-panel')<pos('.body-progress');assert page.locator('.body-progress').evaluate('(e)=>getComputedStyle(e).order')=='0'
        page.screenshot(path=str(OUT/f'10-1211-{state}-css-fixture.png'))
        page.set_content('<style>'+base+css('components/fitness/nutrition-relay.module.css',before)+'</style>'+diary(before))
        if before:assert page.locator('.fm-nutrition-dashboard').first.is_visible();assert pos('.diaryHeading')>700
        else:assert page.locator('.fm-nutrition-dashboard').first.is_hidden();assert page.locator('.dashboardPair').is_hidden();assert pos('.diaryHeading')<200 and pos('.diaryTotal')<350
        page.screenshot(path=str(OUT/f'72-2998-{state}-css-fixture.png'))
    print('PASS: 390×844 Chromium CSS fixture; baseline body-first rule, corrected overview order, diary dashboard hidden and heading visible. No app or React runtime executed.')
    browser.close()
