// Retired hosted fixture authentication. Local fixtures now use only the
// loopback provider in scripts/qa/local-worker.mjs and local-preview/accounts.mjs.
// Keep inert compatibility exports so stale imports cannot authorize a user.
export const stagingHost = 'adp-one-iphone-staging.chatackhiieng.chatgpt.site';
export const stagingProfiles = ['akila-test', 'chiara-test'] as const;
export function stagingTestClient(_request:Request):boolean{return false;}
export function stageAccess(_request:Request):boolean{return false;}
export function stagingUser(_request:Request):{id:string;email:string;metadata?:unknown}|null{return null;}
