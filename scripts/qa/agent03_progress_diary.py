#!/usr/bin/env python3
"""Run against local built app only. Produces matched viewport/full-page captures.
Synthetic fitness API. This does not test database or real auth.
ADP_BASE_URL=http://127.0.0.1:3000 ADP_CAPTURE_DIR=/tmp/adp-agent03-followup python scripts/qa/agent03_progress_diary.py
"""
import os, copy
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from pathlib import Path
from urllib.parse import urlsplit
import re
from playwright.sync_api import sync_playwright, expect
BASE=os.environ.get('ADP_BASE_URL','http://127.0.0.1:3000').rstrip('/')
u=urlsplit(BASE)
assert u.scheme=='http' and u.hostname in ('127.0.0.1','localhost','::1') and not u.username and not u.password and not u.query and not u.fragment, 'Loopback only'
OUT=Path(os.environ.get('ADP_CAPTURE_DIR','/tmp/adp-agent03-followup'));OUT.mkdir(parents=True,exist_ok=True)
now=datetime.now(ZoneInfo('Europe/Rome'));today=now.date().isoformat();yesterday=(now.date()-timedelta(days=1)).isoformat(); owner='synthetic-agent03-capture';exercise='bench'
def workout(id,date,weight,ts):
    return {'id':id,'templateId':None,'name':'QA strength','date':date,'startedAt':ts,'finishedAt':ts+3600000,'status':'completed','revision':1,'exercises':[{'id':id+'-ex','exerciseId':exercise,'rest':90,'notes':'','sets':[{'id':id+'-set','weight':weight,'reps':10,'rpe':None,'rir':None,'completed':True}]}]}
state={**{k:[] for k in ['customHabits','cardioSessions','academicTasks','studyEvents','studySessions','routines','foods','recipes','habitLogs','todos']},
 'targets':{'calories':2200,'protein':150,'carbs':250,'fat':65,'fiber':30,'weight':None,'weeklyWorkouts':4,'timezone':'Europe/Rome','theme':'dark'},
 'exercises':[{'id':exercise,'name':'Synthetic bench','muscle':'Chest','equipment':'Barbell','notes':''}],
 'workouts':[workout('qa-w1',yesterday,40,int((now-timedelta(days=1)).timestamp()*1000)),workout('qa-w2',today,50,int(now.timestamp()*1000))],
 'measurements':[{'id':'qa-m'+str(i),'date':d,'weight':w,'bodyFat':None,'waist':None,'chest':None,'arms':None,'thighs':None,'hips':None,'notes':''} for i,(d,w) in enumerate([(yesterday,80),(today,79.5)])],
 'entries':[{'id':'qa-entry','date':today,'meal':'Lunch','foodId':None,'recipeId':None,'name':'Synthetic lunch','brand':'QA fixture','quantity':1,'unit':'portion','source':'Synthetic fixture','confidence':'User defined','calories':480,'protein':35,'carbs':55,'fat':13,'fiber':3,'sugar':None,'sodium':None,'micronutrients':{}}]}
def handler(route):
    req=route.request;url=urlsplit(req.url)
    if (url.scheme,url.netloc)!=(u.scheme,u.netloc):route.abort();return
    if not url.path.startswith('/api/'):route.continue_();return
    if req.method!='GET':route.fulfill(status=405,json={'error':'Read-only synthetic capture'});return
    if url.path=='/api/fitness':route.fulfill(json={'configured':True,'user':{'id':owner,'name':owner,'email':owner+'@example.test','profile':None},'data':state});return
    if url.path=='/api/hydration':route.fulfill(json={'date':today,'entries':[],'totalMl':0});return
    route.fulfill(status=404,json={'error':'Synthetic capture: endpoint not used'})
def capture(page,name):
    page.screenshot(path=str(OUT/(name+'-390x844.png')),animations='disabled');page.screenshot(path=str(OUT/(name+'-full.png')),full_page=True,animations='disabled')
def visible_top(loc):
    box=loc.bounding_box();assert box and 0<=box['y']<700,box;return box['y']
with sync_playwright() as p:
    launch={'headless':True}
    if os.environ.get('ADP_CHROMIUM'):launch['executable_path']=os.environ['ADP_CHROMIUM']
    browser=p.chromium.launch(**launch);context=browser.new_context(viewport={'width':390,'height':844},timezone_id='Europe/Rome',service_workers='block',device_scale_factor=1)
    context.route('**/*',handler);page=context.new_page();page.set_default_timeout(15000)
    page.goto(BASE+'/#progress');progress=page.locator('[data-figma-node="10:1211"]');expect(progress).to_be_visible()
    page.evaluate('window.scrollTo(0,0)');page.evaluate('document.fonts.ready');
    volume=progress.locator('[data-progress-volume]');strength=progress.get_by_role('button',name='Strength trend, estimated one-rep maximum change; view details');muscle=progress.locator('.muscle-panel')
    expect(volume).to_contain_text('900 kg');expect(strength).to_contain_text('+25');expect(muscle).to_contain_text('Chest');
    assert visible_top(volume)<visible_top(strength)<visible_top(muscle), 'Incorrect overview order'
    capture(page,'10-1211-progress');strength.click();expect(progress.locator('.strength-panel')).to_be_in_viewport();
    page.goto(BASE+'/#nutrition');meals=page.get_by_role('button',name=re.compile('^Open food diary for '));expect(meals).to_be_visible();meals.click()
    diary=page.locator('[data-figma-node="72:2998"]');heading=diary.get_by_role('heading',name='Food diary',exact=True);totals=diary.get_by_label('Daily diary totals');expect(heading).to_be_focused();expect(totals).to_contain_text('480 kcal');assert visible_top(heading)<visible_top(totals);expect(page.locator('.fm-nutrition-dashboard').first).to_be_hidden();capture(page,'72-2998-diary-total')
    diary.get_by_role('button',name='Nutrition',exact=True).click();expect(meals).to_be_focused();expect(page.locator('.fm-nutrition-dashboard').first).to_be_visible()
    lunch=page.locator('.fm-nutrition-dashboard button').filter(has_text='Synthetic lunch');expect(lunch).to_be_visible();lunch.click();expect(heading).to_be_focused();expect(diary.locator('#fm-meal-Lunch')).to_have_attribute('data-selected-meal','true');assert visible_top(heading)<visible_top(totals);capture(page,'72-2998-diary-meal')
    # Current diary is still editable; no save is sent by this read-only visual fixture.
    diary.get_by_role('button',name='Edit Synthetic lunch').click();expect(page.get_by_role('dialog')).to_be_visible();page.keyboard.press('Escape');
    browser.close()
print('PASS: mobile Progress hierarchy and both diary entry points; read-only synthetic browser capture')
