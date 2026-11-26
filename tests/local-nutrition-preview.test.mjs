import assert from 'node:assert/strict';
import test from 'node:test';
import {localNutritionProvider} from '../scripts/qa/local-nutrition.mjs';

test('the local diary fixture preserves owner filters, row identity and history pagination', async () => {
  const handle = localNutritionProvider();
  const call = (owner, method, filters = {}, body) => {
    const url = new URL('http://127.0.0.1:9009/rest/v1/nutrition_logs');
    url.search = new URLSearchParams({user_id: 'eq.' + owner, ...filters}).toString();
    const request = new Request(url, {method, body: body && JSON.stringify(body)});
    return handle(request, owner);
  };
  const early = {id: 'row-b', user_id: 'fixture-a', meal_date: '2026-11-25', calories: 190};
  const late = {...early, id: 'row-a', meal_date: '2026-11-26'};
  const other = {...early, user_id: 'fixture-b', calories: 300};
  for (const row of [late, early, other]) {
    const response = await call(row.user_id, 'POST', {}, row);
    assert.equal(response.status, 201);
    assert.deepEqual(await response.json(), [row]);
  }
  assert.equal((await call('fixture-a', 'POST', {}, early)).status, 409);
  assert.equal((await call('fixture-a', 'GET', {user_id: 'eq.fixture-b'})).status, 403);
  assert.equal((await call('fixture-a', 'PATCH', {id: 'eq.row-b'}, {user_id: 'fixture-b'})).status, 400);
  const page = await call('fixture-a', 'GET', {limit: '1', offset: '1', select: 'id'});
  assert.deepEqual(await page.json(), [{id: late.id}]);
  const filter = {id: 'eq.' + early.id};
  const edit = {...early, calories: 250};
  assert.deepEqual(await (await call('fixture-a', 'PATCH', filter, edit)).json(), [edit]);
  assert.deepEqual(await (await call('fixture-a', 'DELETE', filter)).json(), [edit]);
  assert.deepEqual(await (await call('fixture-a', 'GET', filter)).json(), []);
  assert.deepEqual(await (await call('fixture-b', 'GET', filter)).json(), [other]);
});
