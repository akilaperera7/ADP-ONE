#!/usr/bin/env python3
"""Loopback-only browser check using an intercepted hydration API, not a real DB/auth test."""
import os, copy, json
from pathlib import Path
from datetime import datetime
from zoneinfo import ZoneInfo
from urllib.parse import urlsplit, parse_qs
from playwright.sync_api import sync_playwright, expect
BASE=os.environ.get('ADP_BASE_URL','http://127.0.0.1:3000').rstrip('/')
u=urlsplit(BASE)
assert u.scheme=='http' and u.hostname in ('127.0.0.1','localhost','::1') and not u.username and not u.password and not u.query and not u.fragment
TODAY=datetime.now(ZoneInfo('Europe/Rome')).date().isoformat()
A='synthetic-hydration-a'; B='synthetic-hydration-b'; owner=A; lost=True; records={}; posts=[]
state={**{k:[] for k in ['customHabits','cardioSessions','academicTasks','studyEvents','studySessions','workouts','measurements','entries','habitLogs','todos','exercises','routines','foods','recipes']},'targets':{'calories':2200,'protein':150,'carbs':250,'fat':65,'fiber':30,'weight':None,'weeklyWorkouts':4,'timezone':'Europe/Rome'}}
def handle(route):
    global lost
    req=route.request; url=urlsplit(req.url)
    if (url.scheme,url.netloc)!=(u.scheme,u.netloc): route.abort(); return
    if not url.path.startswith('/api/'): route.continue_(); return
    if url.path=='/api/fitness' and req.method=='GET':
        route.fulfill(json={'configured':True,'user':{'id':owner,'name':owner,'email':owner+'@example.test','profile':None},'data':state}); return
    if url.path!='/api/hydration': route.fulfill(status=404,json={'error':'Synthetic QA endpoint not used'}); return
    if req.method=='GET':
        q=parse_qs(url.query); assert q['expectedOwner']==[owner]; day=q['date'][0]; entries=[v for (o,_),v in records.items() if o==owner and v['date']==day]; route.fulfill(json={'date':day,'entries':entries,'totalMl':sum(e['amountMl'] for e in entries)}); return
    assert req.method=='POST'; body=req.post_data_json; posts.append(copy.deepcopy(body)); assert body['expectedOwner']==owner; v=body['value']; key=(owner,v['id'])
    if body['action']=='save':
        if key in records: assert records[key]==v
        records[key]=v
        if v['amountMl']==750 and lost: lost=False; route.abort('failed'); return
    else:
        assert body['action']=='delete'; assert records[key]['date']==v['date']; del records[key]
    route.fulfill(json={'ok':True})
with sync_playwright() as p:
    launch={'headless':True}
    if os.environ.get('ADP_CHROMIUM'): launch['executable_path']=os.environ['ADP_CHROMIUM']
    browser=p.chromium.launch(**launch); ctx=browser.new_context(viewport={'width':390,'height':844},timezone_id='Europe/Rome',service_workers='block'); ctx.route('**/*',handle); page=ctx.new_page(); page.set_default_timeout(15000)
    def total(n): expect(page.get_by_test_id('hydration-total')).to_have_text(f'{n:,} ml')
    def sheet(): page.get_by_role('button',name='Add water',exact=True).click(); return page.get_by_role('dialog')
    page.goto(BASE+'/#nutrition'); total(0); d=sheet()
    output=Path(os.environ.get('ADP_CAPTURE_DIR','/tmp/adp-relay-hydration')); output.mkdir(parents=True,exist_ok=True)
    geometry=d.evaluate("""el=>{const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}};return {sheet:rect(el),presets:[...el.querySelectorAll('button')].filter(e=>/^\\+ (250|500|750) ml$/.test(e.textContent.trim())).map(rect),computed:{position:getComputedStyle(el).position,padding:getComputedStyle(el).padding,transform:getComputedStyle(el).transform,translate:getComputedStyle(el).translate,grid:getComputedStyle(el).display}}}""")
    print(json.dumps(geometry)); assert abs(geometry['sheet']['x']-8)<=1 and abs(geometry['sheet']['w']-374)<=1; assert abs(geometry['sheet']['h']-203)<=2 and abs(geometry['sheet']['y']-633)<=2; assert len(geometry['presets'])==3
    assert all(abs(r['w']-102)<=1 and abs(r['h']-44)<=1 for r in geometry['presets']); assert all(r['x']+r['w']<=382 for r in geometry['presets'])
    page.screenshot(path=str(output/'water-390x844.png')); page.screenshot(path=str(output/'water-full.png'),full_page=True)
    for amount,n in [(250,250),(500,750)]:
        d.get_by_role('button',name=f'+ {amount} ml',exact=True).click(); expect(d.get_by_text(f'{TODAY} · {n:,} ml · Daily goal not set',exact=True)).to_be_visible()
    d.get_by_role('button',name='+ 750 ml',exact=True).click(); expect(d.get_by_role('button',name='Retry water update')).to_be_enabled(); last=posts[-1]
    page.reload(); total(1500); d=sheet(); d.get_by_role('button',name='Retry water update').click(); expect(d.get_by_role('button',name='+ 250 ml',exact=True)).to_be_enabled(); assert posts[-1]==last and len(records)==3; total(1500)
    d.get_by_text('Water entries · 3',exact=True).click(); d.get_by_role('button',name='Remove water entry 2, 500 ml').click(); d.get_by_role('button',name='Confirm removal').click(); expect(d.get_by_text(f'{TODAY} · 1,000 ml · Daily goal not set',exact=True)).to_be_visible(); page.reload(); total(1000)
    owner=B; page.reload(); total(0); assert not any(k[0]==B for k in records); assert len(records)==2
    owner=A; page.reload(); total(1000); page.get_by_role('button',name='Today · Change date ›',exact=True).click(); page.get_by_role('button',name='Previous day').click(); total(0)
    print('PASS: browser-intercepted HTTP fixture — reload 1500, retry 1500, delete/reload 1000, second account 0, previous day 0'); browser.close()
