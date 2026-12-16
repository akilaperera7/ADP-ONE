#!/usr/bin/env python3
import re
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

WIDTH = int(os.environ.get('ADP_VIEWPORT_WIDTH', '390'))
if WIDTH not in (320, 390, 402):
    raise SystemExit('Unsupported mobile viewport')
HEIGHT = 844
A, B = 'fixture-a', 'fixture-b'
nonce = uuid4().hex[:12]
OUT = Path(os.environ.get('ADP_EVIDENCE', 'screenshots/webkit-accounts')) / nonce
OUT.mkdir(parents=True, exist_ok=False)
titles = {A: f'QA WebKit A {nonce}', B: f'QA WebKit B {nonce}'}
checks = []
console_errors = []
page_errors = []
page_error_details = []
stage = 'preview startup'
network_errors = []
metrics = []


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


def verify_home_macro_bounds(page, name):
    card = page.locator('[data-screen="home"] .fm-home .fm-nutrition')
    expect(card).to_be_visible()
    bounds = card.evaluate("""card => {
        const rect = card.getBoundingClientRect();
        const style = getComputedStyle(card);
        const left = rect.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft);
        const right = rect.right - parseFloat(style.borderRightWidth) - parseFloat(style.paddingRight);
        const children = Array.from(card.querySelectorAll('.fm-macro-body, .fm-macro-body > svg, .fm-macros, .fm-macros > strong, .fm-macro-row, .fm-macro-row small, .fm-track')).map(el => {
            const r = el.getBoundingClientRect();
            return {name: el.getAttribute('class') || el.tagName, left:r.left, right:r.right, width:r.width};
        });
        return {left, right, children, tracks: card.querySelectorAll('.fm-track').length,
                filled: Array.from(card.querySelectorAll('.fm-track > i')).map(el => el.getBoundingClientRect().width)};
    }""")
    assert bounds['tracks'] == 3, f'{name}: missing Home macro tracks {bounds}'
    assert len(bounds['children']) == 13, f'{name}: missing macro elements {bounds}'
    for child in bounds['children']:
        assert child['width'] > 0 and child['left'] >= bounds['left'] - 1 and child['right'] <= bounds['right'] + 1, f'{name}: Home macro child outside card {child}; {bounds}'
    if name == 'home-populated':
        assert len(bounds['filled']) == 3 and all(w > 0 for w in bounds['filled']), f'{name}: expected populated macro bars {bounds}'
    metrics.append({'screen': name, 'homeMacroBounds': bounds})
    pass_check(f'{name}: {WIDTH}px Home nutrition children contained within card padding')


def capture_layout(page, name, settings_back=None):
    screen = page.locator('[data-screen]')
    expect(screen).to_be_visible()
    page.evaluate('document.fonts.ready')
    page.evaluate('window.scrollTo(0, 0)')
    page.screenshot(path=str(OUT / (name + '.png')), animations='disabled')
    if WIDTH == 390:
        page.screenshot(path=str(OUT / (name + '-full.png')), full_page=True, animations='disabled')
    dimensions = page.evaluate("""() => ({
        viewport: innerWidth, width: document.documentElement.scrollWidth,
        height: document.documentElement.scrollHeight
    })""")
    metrics.append({'screen': name, **dimensions})
    assert dimensions['viewport'] == WIDTH, f'{name}: unexpected viewport {dimensions}'
    assert dimensions['width'] <= WIDTH, f'{name}: horizontal overflow {dimensions}'
    if screen.get_attribute('data-screen') == 'home':
        verify_home_macro_bounds(page, name)
    dock = page.get_by_role('navigation', name='Main navigation')
    if settings_back is not None:
        # Mobile Settings is deliberately dockless (figma-mobile.css).
        expect(screen).to_have_attribute('data-screen', 'settings' if settings_back == 'Home' else 'settings-detail')
        expect(page.locator('.one-tabbar')).to_be_hidden()
        expect(dock).to_have_count(0)
        header = page.locator('.v2-brandbar .settings-header-back')
        expect(header).to_have_text('‹ ' + settings_back)
        expect(header).to_be_visible()
        bounds = header.bounding_box()
        assert bounds and bounds['width'] >= 44 and bounds['height'] >= 44, f'{name}: undersized header back {bounds}'
        assert bounds['x'] >= -1 and bounds['x'] + bounds['width'] <= WIDTH + 1, f'{name}: clipped back control {bounds}'
        assert bounds['y'] >= -1 and bounds['y'] + bounds['height'] <= HEIGHT + 1, f'{name}: clipped back control {bounds}'
        page.evaluate('(y) => window.scrollTo(0, y)', dimensions['height'])
        expect(page.locator('.one-tabbar')).to_be_hidden()
        page.evaluate('window.scrollTo(0, 0)')
        pass_check(f'{name}: {WIDTH}px dockless layout and accessible header back')
        return
    expect(dock).to_be_visible()
    for position in (0, dimensions['height']):
        page.evaluate('(y) => window.scrollTo(0, y)', position)
        # The dock may be fixed or sticky; check that it remains reachable.
        bounds = dock.bounding_box()
        assert bounds and bounds['x'] >= -1 and bounds['x'] + bounds['width'] <= WIDTH + 1, f'{name}: dock horizontally clipped {bounds}'
        assert bounds['y'] >= -1 and bounds['y'] + bounds['height'] <= HEIGHT + 1, f'{name}: dock vertically clipped {bounds}'
        for label in ('Academics', 'Financials', 'Home', 'Training', 'Calendar'):
            button = dock.get_by_role('button', name=label, exact=True)
            expect(button).to_be_visible()
            box = button.bounding_box()
            assert box and box['width'] >= 44 and box['height'] >= 44, f'{name}: undersized {label} target {box}'
    page.evaluate('window.scrollTo(0, 0)')
    pass_check(f'{name}: {WIDTH}px layout, dock bounds and touch target dimensions')


def verify_focus(page, context):
    page.goto(BASE + '/#academics')
    page.get_by_role('button', name='Study timer', exact=True).tap()
    overlay = page.get_by_role('dialog', name='Distraction-free focus view')
    mobile = overlay.locator('.mobile-focus-view')
    expect(mobile).to_be_visible()
    subject = 'QA Focus ' + nonce
    mobile.get_by_label('Focus subject').fill(subject)
    mobile.get_by_label('Study topic').fill('Synthetic timer journey')
    mobile.get_by_role('button', name='Start', exact=True).tap()
    expect(mobile.get_by_role('button', name='Pause', exact=True)).to_be_visible()
    # Real elapsed seconds, not a fabricated saved session.
    page.wait_for_timeout(1200)
    mobile.get_by_role('button', name='Pause', exact=True).tap()
    expect(mobile.get_by_role('button', name='Resume', exact=True)).to_be_visible()
    mobile.get_by_role('button', name='Resume', exact=True).tap()
    expect(mobile.get_by_role('button', name='Pause', exact=True)).to_be_visible()
    page.screenshot(path=str(OUT / 'focus-running.png'), animations='disabled')
    mobile.get_by_role('button', name='Finish & log session').tap()
    expect(mobile.get_by_role('button', name='Start', exact=True)).to_be_visible(timeout=20000)
    records = [x for x in fitness(context, A)['studySessions'] if x['subject'] == subject]
    assert len(records) == 1 and records[0]['seconds'] >= 1 and records[0]['source'] == 'timer', records
    overlay.get_by_role('button', name='Exit focus view').tap()
    expect(overlay).to_be_hidden()
    with page.expect_response(lambda response: response.url == BASE + '/api/fitness' and response.request.method == 'GET') as restored:
        page.reload()
    workspace = restored.value.json()
    assert workspace['user']['id'] == A
    assert [x for x in workspace['data']['studySessions'] if x['subject'] == subject] == records
    pass_check('Focus timer start, pause, resume, finish and persisted single session')


def verify_food(page, context):
    name = 'QA oats ' + nonce
    food = {'id': 'qa-food-' + nonce, 'name': name, 'brand': 'QA', 'unit': 'g',
            'servingSize': 100, 'calories': 200, 'protein': 10, 'carbs': 30, 'fat': 4,
            'fiber': 3, 'sugar': None, 'sodium': None, 'source': 'Synthetic fixture',
            'confidence': 'User defined'}
    # Seed the reusable food only. All diary writes below are actual UI operations.
    assert fitness(context, A) is not None
    response = context.request.post(BASE + '/api/fitness', max_redirects=0,
        headers={'Origin': BASE, 'X-ADP-Expected-Account': A, 'Content-Type': 'application/json'},
        data=json.dumps({'action': 'save', 'collection': 'foods', 'value': food}))
    assert response.status == 200, f'Food seed status {response.status}'
    # Load the seeded workspace in a single document navigation.
    page.goto(BASE + '/?fixture=' + nonce + '#nutrition')
    def open_diary():
        page.get_by_role('button', name='Open food diary for ', exact=False).tap()
        expect(page.get_by_role('heading', name='Food diary', exact=True)).to_be_visible()
    def saved_entries():
        return [x for x in fitness(context, A)['entries'] if x.get('foodId') == food['id']]
    open_diary()
    page.get_by_role('button', name='Add food to Lunch').tap()
    dialog = page.get_by_role('dialog')
    dialog.get_by_role('button', name='Select ›', exact=True).tap()
    dialog.get_by_role('option', name=name, exact=False).tap()
    dialog.locator('fieldset input').fill('150')
    dialog.get_by_role('button', name=re.compile(r'^(Add to diary|Save entry)$')).tap()
    expect(dialog).to_be_hidden(timeout=20000)
    expect(page.get_by_role('button', name='Edit ' + name)).to_be_visible()
    records = saved_entries()
    assert len(records) == 1 and records[0]['calories'] == 300, records
    page.get_by_role('button', name='Edit ' + name).tap()
    dialog.locator('fieldset input').fill('50')
    dialog.get_by_role('combobox', name='Meal').tap()
    page.get_by_role('option', name='Dinner', exact=True).tap()
    dialog.get_by_role('button', name=re.compile(r'^(Add to diary|Save entry)$')).tap()
    expect(dialog).to_be_hidden(timeout=20000)
    page.reload()
    open_diary()
    expect(page.locator('#fm-meal-Dinner').get_by_role('button', name='Edit ' + name)).to_be_visible()
    records = saved_entries()
    assert len(records) == 1 and [records[0][k] for k in ('meal', 'quantity', 'calories', 'protein', 'carbs', 'fat')] == ['Dinner', 50, 100, 5, 15, 2], records
    page.screenshot(path=str(OUT / 'food-diary.png'), animations='disabled')
    if WIDTH == 390:
        page.screenshot(path=str(OUT / 'food-diary-full.png'), full_page=True, animations='disabled')
    # The existing actual diary edit above supplies nonzero macros; check Home before deleting.
    page.goto(BASE + '/#home')
    expect(page.locator('[data-screen="home"] .fm-home .fm-macros > strong')).to_contain_text('100 /')
    capture_layout(page, 'home-populated')
    page.goto(BASE + '/#nutrition')
    open_diary()
    expect(page.get_by_role('button', name='Edit ' + name)).to_be_visible()
    page.get_by_role('button', name='Delete ' + name).tap()
    page.get_by_role('alertdialog').get_by_role('button', name='Remove', exact=True).tap()
    expect(page.get_by_role('button', name='Edit ' + name)).to_have_count(0)
    assert saved_entries() == []
    page.reload()
    open_diary()
    expect(page.get_by_role('button', name='Edit ' + name)).to_have_count(0)
    pass_check('Food diary add, portion and meal edit, calculated macros, reload and delete')


def mobile_journeys(page, context):
    dock = page.get_by_role('navigation', name='Main navigation')
    def navigate(label, route, selector):
        dock.get_by_role('button', name=label, exact=True).tap()
        expect(page.locator(f'[data-screen="{route}"] {selector}').first).to_be_visible()
        expect(dock.get_by_role('button', name=label, exact=True)).to_have_attribute('aria-current', 'page')
        capture_layout(page, route)
    navigate('Home', 'home', '.fm-actions')
    page.get_by_role('button', name='Tasks & habits', exact=True).filter(visible=True).first.tap()
    expect(page.locator('[data-screen="my-tasks"]')).to_be_visible()
    group = page.get_by_role('group', name='Tasks and habits sections')
    for tab in ('Tasks', 'Habits'):
        group.get_by_role('button', name=tab, exact=True).tap()
        capture_layout(page, 'tracker-' + tab.lower())
    navigate('Home', 'home', '.fm-actions')
    navigate('Academics', 'academics', '.fm-study-pair')
    expect(page.get_by_role('button', name='Study timer', exact=True)).to_be_visible()
    navigate('Financials', 'financials', '.fm-finance')
    navigate('Training', 'training', '.fm-training')
    navigate('Calendar', 'calendar', 'h1')
    for mode in ('Day', 'Week', 'Month'):
        page.get_by_role('button', name=mode, exact=True).filter(visible=True).first.tap()
        capture_layout(page, 'calendar-' + mode.lower())
    navigate('Home', 'home', '.fm-actions')
    page.get_by_role('button', name='Log nutrition', exact=True).filter(visible=True).first.tap()
    expect(page.locator('[data-screen="nutrition"]')).to_be_visible()
    # Quick log intentionally opens a modal; background navigation is inert.
    dialog = page.get_by_role('dialog')
    expect(dialog.get_by_role('heading', name='Log food', exact=True)).to_be_visible()
    expect(dock).to_have_count(0)
    page.screenshot(path=str(OUT / 'nutrition-quick-log.png'), animations='disabled')
    before = fitness(context, A)['entries']
    dialog.get_by_role('button', name='Close', exact=True).tap()
    expect(dialog).to_be_hidden()
    assert fitness(context, A)['entries'] == before, 'Dismissal unexpectedly saved a food entry'
    capture_layout(page, 'nutrition-entry')
    pass_check('Quick nutrition modal dismissal restores dock without writing')
    navigate('Home', 'home', '.fm-actions')
    settings = page.locator('[data-screen="settings"] .fm-settings')
    header_back = page.locator('.v2-brandbar .settings-header-back')
    def open_settings():
        page.locator('.v2-brandbar').get_by_role('button', name='Settings', exact=True).tap()
        expect(settings).to_be_visible()
    def open_appearance():
        settings.get_by_role('link', name='Appearance', exact=False).tap()
        expect(page.get_by_role('region', name='Theme')).to_be_visible()
    open_settings()
    capture_layout(page, 'settings', settings_back='Home')
    # Actual history back from Settings to preceding Home, not a hidden dock tap.
    page.go_back()
    expect(page.locator('[data-screen="home"] .fm-actions')).to_be_visible()
    capture_layout(page, 'home-after-history-back')
    open_settings()
    header_back.tap()
    expect(page.locator('[data-screen="home"] .fm-actions')).to_be_visible()
    capture_layout(page, 'home-after-settings-back')
    pass_check('Settings browser history and header back both restore Home dock')
    open_settings()
    open_appearance()
    theme = page.get_by_role('region', name='Theme')
    capture_layout(page, 'appearance', settings_back='Settings')
    page.go_back()
    expect(settings).to_be_visible()
    capture_layout(page, 'settings-after-detail-history', settings_back='Home')
    open_appearance()
    for color in ('Dark', 'Light'):
        choice = theme.get_by_role('button', name=color, exact=False)
        choice.tap()
        expect(choice).to_have_attribute('aria-pressed', 'true')
        page.reload()
        expect(choice).to_have_attribute('aria-pressed', 'true')
        assert fitness(context, A)['targets']['theme'] == color.lower()
        capture_layout(page, 'appearance-' + color.lower(), settings_back='Settings')
        header_back.tap()
        expect(settings).to_be_visible()
        capture_layout(page, 'settings-' + color.lower(), settings_back='Home')
        header_back.tap()
        expect(page.locator('[data-screen="home"] .fm-actions')).to_be_visible()
        capture_layout(page, 'home-' + color.lower())
        open_settings()
        open_appearance()
        pass_check(f'{color} appearance persists through reload and server read; both header back controls restore dock')
    theme.get_by_role('button', name='Dark', exact=False).tap()
    expect(theme.get_by_role('button', name='Dark', exact=False)).to_have_attribute('aria-pressed', 'true')
    header_back.tap()
    expect(settings).to_be_visible()
    header_back.tap()
    expect(page.locator('[data-screen="home"] .fm-actions')).to_be_visible()
    capture_layout(page, 'home-restored-dark')
    assert not page_errors, f'Uncaught browser exceptions: {page_errors}'


status = 'NOT RUN'
(OUT / 'report.json').write_text(json.dumps({'status': status, 'engine': 'webkit',
    'physicalSafari': 'NOT RUN'}, indent=2), encoding='utf-8')
with sync_playwright() as p:
    browser = p.webkit.launch(headless=True)
    status = 'FAIL'
    try:
        context = browser.new_context(viewport={'width': WIDTH, 'height': HEIGHT},
                                      device_scale_factor=2, is_mobile=True, has_touch=True,
                                      timezone_id='Europe/Rome', service_workers='block')
        context.set_default_timeout(20000)
        def observe(page):
            def record_error(error):
                page_errors.append(str(error))
                detail = {'stage': stage, 'path': urlsplit(page.url).path,
                          'lastCheck': checks[-1] if checks else None,
                          'message': str(error), 'stack': error.stack}
                page_error_details.append(detail)
                print('WebKit page error:', json.dumps(detail), flush=True)
            page.on('pageerror', record_error)
            page.on('console', lambda message: console_errors.append(message.text) if message.type == 'error' else None)
            page.on('requestfailed', lambda request: network_errors.append({'url': request.url, 'failure': request.failure}) if request.url.startswith(BASE + '/') else None)
            page.on('response', lambda response: network_errors.append({'url': response.url, 'status': response.status}) if response.url.startswith(BASE + '/') and response.status >= 400 else None)
        context.on('page', observe)
        context.route('**/*', lambda route: route.continue_() if
                      route.request.url.startswith(BASE + '/') else route.abort())
        chooser = context.request.get(BASE + '/staging-accounts', max_redirects=0)
        assert chooser.status == 200 and 'Closing the server clears both accounts.' in chooser.text(), 'Not the isolated account preview'
        signed_out = context.request.get(BASE + '/api/fitness', max_redirects=0)
        assert signed_out.status == 401 and signed_out.json()['user'] is None
        pass_check('Signed-out fitness request denied')
        first = context.new_page()
        stage = 'open account A'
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
        stage = 'switch to account B'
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
        stage = 'switch back to account A'
        choose(second, A, other=first)
        expect(checkbox(first, A, True)).to_be_visible()
        expect(checkbox(first, B)).to_have_count(0)
        data = fitness(context, A)['academicTasks']
        assert sum(t['id'] == task_id and t['completed'] for t in data) == 1
        assert all(t['title'] != titles[B] for t in data)
        pass_check('Switch back restores A and confirms stale delete did not change A')
        stage = 'mobile navigation'
        mobile_journeys(first, context)
        stage = 'focus timer'
        verify_focus(first, context)
        stage = 'food diary'
        verify_food(first, context)
        assert not page_errors, f'Uncaught browser exceptions: {page_errors}'
        status = 'PASS'
    except Exception:
        for index, failed_page in enumerate(context.pages if 'context' in locals() else []):
            try:
                failed_page.screenshot(path=str(OUT / f'failure-{index}.png'), animations='disabled', timeout=5000)
            except Exception:
                pass
        raise
    finally:
        (OUT / 'report.json').write_text(json.dumps({'status': status, 'engine': 'webkit',
            'engineVersion': browser.version, 'fixture': 'disposable local account preview',
            'checks': checks, 'viewport': [WIDTH, HEIGHT], 'metrics': metrics,
            'consoleErrors': console_errors, 'pageErrors': page_errors, 'pageErrorDetails': page_error_details, 'networkErrors': network_errors, 'physicalSafari': 'NOT RUN'}, indent=2), encoding='utf-8')
        browser.close()
