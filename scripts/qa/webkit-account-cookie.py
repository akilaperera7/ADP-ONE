#!/usr/bin/env python3
"""WebKit smoke test for the built, disposable local account preview only."""
import json
import os
from pathlib import Path
from urllib.parse import urlsplit
from uuid import uuid4

BASE = os.environ.get('ADP_BASE_URL', 'http://127.0.0.1:8374').rstrip('/')
u = urlsplit(BASE)
if (u.scheme != 'http' or u.hostname != '127.0.0.1' or not u.port
        or u.username or u.password or u.path or u.query or u.fragment):
    raise SystemExit('Use only the disposable 127.0.0.1 account preview.')
from playwright.sync_api import sync_playwright, expect

A, B = 'fixture-a', 'fixture-b'
nonce = uuid4().hex[:12]
OUT = Path(os.environ.get('ADP_EVIDENCE', 'screenshots/webkit-accounts')) / nonce
OUT.mkdir(parents=True, exist_ok=False)
titles = {A: f'QA WebKit A {nonce}', B: f'QA WebKit B {nonce}'}
checks = []


def pass_check(name):
    checks.append(name)
    print('PASS:', name, flush=True)


def fitness(context, owner):
    r = context.request.get(BASE + '/api/fitness', max_redirects=0)
    assert r.status == 200, f'Fitness status {r.status}'
    payload = r.json()
    assert payload['user']['id'] == owner, 'Unexpected fixture identity'
    return payload['data']


def tasks(page):
    page.goto(BASE + '/#my-tasks')
    page.get_by_role('group', name='Tasks and habits sections').get_by_role(
        'button', name='Tasks', exact=True).click()
    expect(page.get_by_label('Search tasks')).to_be_visible()


def checkbox(page, owner, completed=False):
    return page.locator('.v2-task').get_by_role(
        'checkbox', name=('Reopen ' if completed else 'Complete ') + titles[owner], exact=True)


def add_task(page, context, owner):
    page.get_by_role('button', name='Add task', exact=True).click()
    dialog = page.get_by_role('dialog')
    dialog.get_by_placeholder('What needs to get done?').fill(titles[owner])
    dialog.get_by_role('button', name='Save task', exact=True).click()
    expect(dialog).to_be_hidden()
    expect(checkbox(page, owner)).to_be_visible()
    matches = [t for t in fitness(context, owner)['academicTasks'] if t['title'] == titles[owner]]
    assert len(matches) == 1, 'Task not persisted exactly once'
    return matches[0]['id']


def choose(page, owner, other=None):
    page.goto(BASE + '/staging-accounts')
    expect(page.get_by_role('heading', name='Local staging accounts')).to_be_visible()
    expect(page.get_by_text('Closing the server clears both accounts.', exact=False)).to_be_visible()
    def is_fitness(r):
        return r.url == BASE + '/api/fitness' and r.request.method == 'GET'
    if other is None:
        with page.expect_response(is_fitness) as response:
            page.get_by_role('button', name='Open account ' + owner[-1].upper()).click()
        assert response.value.json()['user']['id'] == owner
    else:
        # Actual cookie change in one tab must trigger a reload in the other.
        with other.expect_response(is_fitness) as switched:
            with page.expect_response(is_fitness) as opened:
                page.get_by_role('button', name='Open account ' + owner[-1].upper()).click()
            assert opened.value.json()['user']['id'] == owner
        assert switched.value.json()['user']['id'] == owner


status = 'NOT RUN'
(OUT / 'report.json').write_text(json.dumps({'status': status, 'engine': 'webkit',
    'physicalSafari': 'NOT RUN'}, indent=2), encoding='utf-8')
with sync_playwright() as p:
    browser = p.webkit.launch(headless=True)
    status = 'FAIL'
    try:
        context = browser.new_context(viewport={'width': 390, 'height': 844},
                                      device_scale_factor=2, is_mobile=True, has_touch=True,
                                      timezone_id='Europe/Rome', service_workers='block')
        context.set_default_timeout(20000)
        context.route('**/*', lambda route: route.continue_() if
                      route.request.url.startswith(BASE + '/') else route.abort())
        chooser = context.request.get(BASE + '/staging-accounts', max_redirects=0)
        assert chooser.status == 200 and 'Closing the server clears both accounts.' in chooser.text(), 'Not the isolated account preview'
        signed_out = context.request.get(BASE + '/api/fitness', max_redirects=0)
        assert signed_out.status == 401 and signed_out.json()['user'] is None
        pass_check('Signed-out fitness request denied')
        first = context.new_page()
        choose(first, A)
        tasks(first)
        task_id = add_task(first, context, A)
        checkbox(first, A).click()
        expect(checkbox(first, A, True)).to_be_visible()
        first.reload()
        expect(checkbox(first, A, True)).to_be_visible()
        assert next(t for t in fitness(context, A)['academicTasks'] if t['id'] == task_id)['completed'] is True
        first.screenshot(path=str(OUT / 'account-a.png'), animations='disabled')
        pass_check('Account A: create, complete, reload and persisted record')
        second = context.new_page()
        choose(second, B, other=first)
        expect(first.get_by_label('Search tasks')).to_be_visible()
        expect(checkbox(first, A, True)).to_have_count(0)
        assert all(t['id'] != task_id for t in fitness(context, B)['academicTasks'])
        stale = context.request.post(BASE + '/api/fitness', max_redirects=0,
                                     headers={'Origin': BASE, 'X-ADP-Expected-Account': A, 'Content-Type': 'application/json'},
                                     data=json.dumps({'action': 'delete', 'collection': 'academicTasks', 'id': task_id}))
        assert stale.status == 409, f'Stale-owner delete status {stale.status}'
        pass_check('Cross-tab switch hides A records; stale-owner delete rejected')
        tasks(second)
        add_task(second, context, B)
        second.reload()
        expect(checkbox(second, B)).to_be_visible()
        second.screenshot(path=str(OUT / 'account-b.png'), animations='disabled')
        pass_check('Account B: create and reload independent record')
        choose(second, A, other=first)
        expect(checkbox(first, A, True)).to_be_visible()
        expect(checkbox(first, B)).to_have_count(0)
        data = fitness(context, A)['academicTasks']
        assert sum(t['id'] == task_id and t['completed'] for t in data) == 1
        assert all(t['title'] != titles[B] for t in data)
        pass_check('Switch back restores A and confirms stale delete did not change A')
        status = 'PASS'
    finally:
        (OUT / 'report.json').write_text(json.dumps({'status': status, 'engine': 'webkit',
            'engineVersion': browser.version, 'fixture': 'disposable local account preview',
            'checks': checks, 'physicalSafari': 'NOT RUN'}, indent=2), encoding='utf-8')
        browser.close()
