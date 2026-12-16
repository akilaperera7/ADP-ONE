#!/usr/bin/env python3
"""Loopback-only UI integration harness. Synthetic API interception, not a DB/auth test.
Run against a built ADP app: ADP_BASE_URL=http://127.0.0.1:3000 python scripts/qa/agent03_journeys.py
Requires playwright and Chromium. Never accepts a production host.
"""
import os, copy, re
from urllib.parse import urlsplit
from datetime import datetime
from zoneinfo import ZoneInfo
from playwright.sync_api import sync_playwright, expect

BASE=os.environ.get('ADP_BASE_URL','http://127.0.0.1:3000').rstrip('/')
u=urlsplit(BASE)
assert u.scheme=='http' and u.hostname in ('127.0.0.1','localhost','::1') and not u.username and not u.password and not u.query and not u.fragment, 'Use local staging only.'
TODAY=datetime.now(ZoneInfo('Europe/Rome')).date().isoformat()
A='synthetic-agent03-a'; B='synthetic-agent03-b'
FOOD='fixture-food'; RECIPE='fixture-recipe'; ROUTINE='fixture-routine'; EXERCISE='fixture-exercise'
NUTRIENTS={'calories':200,'protein':20,'carbs':10,'fat':8,'fiber':2,'sugar':None,'sodium':100,'micronutrients':{'iron':2}}

def state():
    return {**{k:[] for k in ['customHabits','cardioSessions','academicTasks','studyEvents','studySessions','workouts','measurements','entries','habitLogs','todos']},
      'targets':{'calories':2200,'protein':150,'carbs':250,'fat':65,'fiber':30,'weight':None,'weeklyWorkouts':4,'timezone':'Europe/Rome'},
      'exercises':[{'id':EXERCISE,'name':'Synthetic bench','muscle':'Chest','equipment':'Barbell','notes':''}],
      'routines':[{'id':ROUTINE,'name':'Synthetic routine','description':'QA only','days':list(range(7)),'cardioMinutes':0,'cardioIncline':None,'cardioSpeed':None,'exercises':[{'id':'fixture-plan-ex','exerciseId':EXERCISE,'sets':2,'reps':10,'weight':10,'rest':90,'notes':'','rpe':None,'rir':None}]}],
      'foods':[{'id':FOOD,'name':'Synthetic dry rice','brand':'QA','unit':'g','servingSize':100,'source':'Synthetic fixture','confidence':'User defined',**copy.deepcopy(NUTRIENTS)}],
      'recipes':[{'id':RECIPE,'name':'Synthetic recipe','portions':4,'notes':'QA only','ingredients':[{'id':'fixture-ingredient','foodId':FOOD,'quantity':400}]}]}

def scale(src,factor):
    return {**{k:None if src.get(k) is None else src[k]*factor for k in ('calories','protein','carbs','fat','fiber','sugar','sodium')},'micronutrients':{k:None if v is None else v*factor for k,v in src.get('micronutrients',{}).items()}}

states={A:state(), B:state()}; owner=A; hold_workouts=True; lost_entry=True; requests=[]; captured_start=None

def handler(route):
    global captured_start,lost_entry
    req=route.request; url=urlsplit(req.url)
    if (url.scheme,url.netloc)!=(u.scheme,u.netloc):
        route.abort(); return
    if not url.path.startswith('/api/'):
        route.continue_(); return
    # Prevent all real app API calls, including notification endpoints.
    if url.path!='/api/fitness':
        route.fulfill(status=404,json={'error':'Synthetic QA: endpoint not used'}); return
    s=states[owner]
    if req.method=='GET':
        route.fulfill(json={'configured':True,'user':{'id':owner,'name':owner,'email':owner+'@example.test','profile':None},'data':s}); return
    body=req.post_data_json; collection=body['collection']; action=body['action']; requests.append((owner,copy.deepcopy(body)))
    if collection not in ('workouts','entries'):
        route.fulfill(status=400,json={'error':'Unexpected QA write'}); return
    if action=='delete':
        s[collection]=[v for v in s[collection] if v['id']!=body['id']]; route.fulfill(json={'ok':True}); return
    v=copy.deepcopy(body['value']); old=next((x for x in s[collection] if x['id']==v['id']),None)
    if collection=='workouts':
        if captured_start is None: captured_start=v['id']
        if hold_workouts and old is not None:
            route.abort('failed'); return
        if old is not None and {k:x for k,x in old.items() if k!='revision'}=={k:x for k,x in v.items() if k!='revision'}:
            record=old
        elif v['revision']!=(old['revision'] if old else 0):
            route.fulfill(status=409,json={'error':'Stale fixture revision'}); return
        else: record={**v,'revision':v['revision']+1}
    else:
        if old:
            assert old['foodId']==v['foodId'] and old['recipeId']==v['recipeId']
            record={**old,**scale(old,v['quantity']/old['quantity']),**v}
        else:
            f=s['foods'][0]; r=s['recipes'][0]; recipe=bool(v['recipeId']); factor=v['quantity']*r['ingredients'][0]['quantity']/100/r['portions'] if recipe else v['quantity']/100
            record={**v,**scale(f,factor),'name':r['name'] if recipe else f['name'],'brand':'Recipe' if recipe else f['brand'],'unit':'portion' if recipe else f['unit'],'source':f['source'],'confidence':f['confidence']}
    s[collection]=[x for x in s[collection] if x['id']!=record['id']]+[record]
    if collection=='workouts' and hold_workouts:
        route.abort('failed'); return
    if collection=='entries' and lost_entry:
        lost_entry=False; route.abort('failed'); return
    route.fulfill(json={'value':record})

from pathlib import Path
OUT=Path(os.environ.get('ADP_CAPTURE_DIR','/tmp/adp-relay-journeys')); OUT.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
    launch={'headless':True}
    if os.environ.get('ADP_CHROMIUM'): launch['executable_path']=os.environ['ADP_CHROMIUM']
    browser=p.chromium.launch(**launch)
    context=browser.new_context(viewport={'width':390,'height':844},timezone_id='Europe/Rome',service_workers='block')
    context.route('**/*',handler)
    page=context.new_page(); page.set_default_timeout(15000)
    def capture(node):
        page.screenshot(path=str(OUT/(node+'-390x844.png')),animations='disabled'); page.screenshot(path=str(OUT/(node+'-full.png')),full_page=True,animations='disabled')
    def go(hashroute):
        page.goto(BASE+'/#'+hashroute)
    def reload_as(account,hashroute):
        global owner,page
        # Close the old document under its original account before simulating a new login.
        page.close(); owner=account; page=context.new_page(); page.set_default_timeout(15000); page.goto(BASE+'/#'+hashroute)
    # Start through plan, lose first response after mock server commit.
    go('training'); page.locator('.fm-training-hero .fm-primary').click()
    expect(page.locator('.fm-routine-plan')).to_be_visible(); capture('19-1539-plan')
    page.get_by_role('button',name='Start workout',exact=True).click()
    expect(page.get_by_text('On device · save pending',exact=True)).to_be_visible(); capture('7-967-active')
    page.get_by_label('Synthetic bench, set 1, weight kg').fill('12.5')
    page.get_by_role('checkbox',name='Synthetic bench, set 1, complete').click()
    expect(page.get_by_label('Rest timer')).to_be_visible()
    page.locator('.workout-back').click()
    expect(page.locator('.fm-training-hero .fm-primary')).to_have_text('Resume workout')
    # Switch to an independent synthetic account, then restore A's pending journal.
    reload_as(B,'training'); expect(page.locator('.fm-training-hero .fm-primary')).to_have_text('Open workout plan')
    assert not states[B]['workouts']; assert not any(x[0]==B for x in requests)
    hold_workouts=False
    reload_as(A,'training'); page.locator('.fm-training-hero .fm-primary').click()
    expect(page.get_by_label('Synthetic bench, set 1, weight kg')).to_have_value('12.5')
    expect(page.get_by_role('checkbox',name='Synthetic bench, set 1, complete')).to_have_attribute('aria-checked','true')
    page.get_by_role('button',name='Finish',exact=True).click()
    page.get_by_role('button',name='Finish and save',exact=True).click()
    expect(page.get_by_text('SESSION COMPLETE',exact=True)).to_be_visible(); capture('20-1839-complete')
    page.get_by_role('button',name='View workout history').click()
    expect(page.locator('.history-list button')).to_have_count(1)
    expect(page.locator('.history-list')).to_contain_text('125'); capture('7-1018-history')
    assert len(states[A]['workouts'])==1 and states[A]['workouts'][0]['id']==captured_start
    assert states[A]['workouts'][0]['status']=='completed'
    print('PASS UI start / lost response / interrupt / owner switch / resume / finish / history (mock API)')
    go('progress'); expect(page.locator('.v2-muscle-figure img')).to_be_visible(); capture('10-1211-progress'); page.locator('.v2-muscle-figure').scroll_into_view_if_needed(); capture('10-1211-muscle-scroll')
    # Recipe chooser, lost response then exact retry, then change library on reload.
    go('nutrition'); page.locator('.fm-nutrition-dashboard').get_by_role('button',name='Log food').click()
    dialog=page.get_by_role('dialog'); expect(dialog).to_be_visible(); expect(dialog.get_by_role('heading',name='Log food',exact=True)).to_be_visible(); capture('93-3504-log-overview')
    expect(dialog.get_by_role('button',name='Add to diary',exact=True)).to_be_disabled()
    dialog.get_by_role('button',name='Select ›',exact=True).click(); expect(dialog.get_by_role('heading',name='Choose food',exact=True)).to_be_visible()
    box=dialog.bounding_box(); assert box and abs(box['width']-390)<=1 and abs(box['height']-844)<=1, box
    dialog.get_by_role('button',name='‹ Log food',exact=True).click(); expect(dialog.get_by_role('heading',name='Log food',exact=True)).to_be_visible()
    dialog.get_by_placeholder('Search foods, brands or recipes').fill('no such food'); expect(dialog.get_by_text('No matching saved foods',exact=True)).to_be_visible(); expect(dialog.get_by_text('No matching recipes',exact=True)).to_be_visible()
    dialog.get_by_role('button',name='Create saved food').click(); expect(page.get_by_role('heading',name='Save a food',exact=True)).to_be_visible()
    page.get_by_role('dialog').get_by_role('button',name='Cancel',exact=True).click(); expect(dialog.get_by_role('heading',name='Choose food',exact=True)).to_be_visible()
    dialog.get_by_placeholder('Search foods, brands or recipes').fill('Synthetic recipe'); expect(dialog.get_by_text('No matching saved foods',exact=True)).to_be_visible(); capture('72-3029-search')
    dialog.get_by_text('Synthetic recipe',exact=True).click()
    dialog.get_by_label('Exact amount').fill('1'); capture('72-3057-portion'); page.set_viewport_size({'width':390,'height':520}); capture('72-3057-reduced-viewport-not-native-keyboard'); page.set_viewport_size({'width':390,'height':844})
    dialog.get_by_role('button',name=re.compile(r'^(Add to diary|Save entry)$')).click()
    expect(dialog.get_by_role('button',name='Retry save')).to_be_visible()
    expect(dialog.get_by_label('Exact amount')).to_be_disabled()
    dialog.get_by_role('button',name='Retry save').click()
    expect(dialog).to_have_count(0)
    entry_saves=[x[1]['value'] for x in requests if x[0]==A and x[1]['collection']=='entries' and x[1]['action']=='save']
    assert len(entry_saves)==2 and entry_saves[0]==entry_saves[1]
    assert len(states[A]['entries'])==1 and states[A]['entries'][0]['calories']==200
    states[A]['foods'][0]['calories']=500; states[A]['recipes'][0]['portions']=2
    page.reload(); expect(page.locator('.fm-goal-value')).to_contain_text('200 /')
    page.locator('.fm-nutrition-dashboard').get_by_role('button',name=re.compile(r'Lunch')).click()
    capture('72-2998-diary'); page.get_by_role('button',name='Edit Synthetic recipe').click()
    dialog=page.get_by_role('dialog'); dialog.get_by_label('Exact amount').fill('1.5'); capture('72-3088-edit')
    dialog.get_by_role('combobox',name='Meal').click(); page.get_by_role('option',name='Dinner').click()
    dialog.get_by_role('button',name=re.compile(r'^(Add to diary|Save entry)$')).click(); expect(dialog).to_have_count(0)
    expect(page.locator('.fm-goal-value')).to_contain_text('300 /')
    assert states[A]['entries'][0]['calories']==300 and states[A]['entries'][0]['meal']=='Dinner'
    page.get_by_role('button',name='Delete Synthetic recipe').click(); expect(page.get_by_role('alertdialog')).to_be_visible(); capture('94-3427-remove-alert'); page.get_by_role('button',name='Cancel',exact=True).click()
    assert len(states[A]['entries'])==1
    page.get_by_role('button',name='Delete Synthetic recipe').click(); page.get_by_role('alertdialog').get_by_role('button',name='Remove').click()
    expect(page.locator('.fm-goal-value')).to_contain_text('0 /'); assert len(states[A]['entries'])==0 and len(states[A]['recipes'])==1
    page.reload(); expect(page.locator('.fm-goal-value')).to_contain_text('0 /')
    # Independent fresh food entry after recipe deletion, current library is 500 kcal per 100 g.
    page.locator('.fm-nutrition-dashboard').get_by_role('button',name='Log food').click(); dialog=page.get_by_role('dialog')
    dialog.get_by_placeholder('Search foods, brands or recipes').fill('Synthetic dry rice'); dialog.get_by_role('option',name=re.compile('Synthetic dry rice')).click(); dialog.get_by_label('Exact amount').fill('50'); dialog.get_by_role('button',name=re.compile(r'^(Add to diary|Save entry)$')).click(); expect(dialog).to_have_count(0)
    expect(page.locator('.fm-goal-value')).to_contain_text('250 /'); assert states[A]['entries'][0]['calories']==250
    reload_as(B,'nutrition'); expect(page.locator('.fm-goal-value')).to_contain_text('0 /'); assert not states[B]['entries']
    print('PASS UI recipe / exact retry / historical edit / delete / totals / fresh food / owner isolation (mock API)')
    browser.close()
