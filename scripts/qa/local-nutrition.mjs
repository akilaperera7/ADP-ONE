// The account preview exercises the Worker's nutrition_logs client offline.
// Each localWorker instance has its own disposable rows.
export function localNutritionProvider() {
  const accounts = new Map();
  return async function handle(request, owner) {
    const query = new URL(request.url).searchParams;
    if (query.get('user_id') !== 'eq.' + owner) return new Response(null, {status: 403});
    const rows = accounts.get(owner) ?? new Map();
    accounts.set(owner, rows);
    const filter = query.get('id');
    if (filter !== null && !filter.startsWith('eq.')) return new Response(null, {status: 400});
    const id = filter?.slice(3);

    if (request.method === 'GET') {
      const matching = id === undefined ? [...rows.values()] : [rows.get(id)].filter(Boolean);
      matching.sort((a, b) => a.meal_date.localeCompare(b.meal_date) || a.id.localeCompare(b.id));
      const offset = Number(query.get('offset') ?? 0);
      const limit = Number(query.get('limit') ?? matching.length);
      const page = matching.slice(offset, offset + limit);
      return Response.json(query.get('select') === 'id' ? page.map(row => ({id: row.id})) : page);
    }
    if (request.method === 'POST') {
      const row = await request.json();
      if (row.user_id !== owner || !row.id) return new Response(null, {status: 400});
      if (rows.has(row.id)) return new Response(null, {status: 409});
      rows.set(row.id, row);
      return Response.json([row], {status: 201});
    }
    if (!['PATCH', 'DELETE'].includes(request.method)) return new Response(null, {status: 405});
    if (!id) return new Response(null, {status: 400});
    const row = rows.get(id);
    if (!row) return Response.json([]);
    if (request.method === 'DELETE') {
      rows.delete(id);
      return Response.json([row]);
    }
    const changes = await request.json();
    if (changes.user_id !== owner || (changes.id !== undefined && changes.id !== id)) {
      return new Response(null, {status: 400});
    }
    const updated = {...row, ...changes};
    rows.set(id, updated);
    return Response.json([updated]);
  };
}
