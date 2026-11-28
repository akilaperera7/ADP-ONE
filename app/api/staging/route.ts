// Historical hosted fixture chooser is intentionally disabled. The disposable
// local preview retains its separate /staging-accounts route.
export const dynamic='force-dynamic';
function disabled(){return new Response('Not found',{status:404,headers:{'Cache-Control':'private, no-store','Content-Type':'text/plain; charset=utf-8'}});}
export const GET=disabled;
export const POST=disabled;
