import type {Database} from './repository';
export class HydrationError extends Error {status:number;constructor(message:string,status=400){super(message);this.status=status;}}
export type HydrationEntry={id:string;date:string;amountMl:number};
export type HydrationDay={date:string;entries:HydrationEntry[];totalMl:number};
export function hydrationDate(value:unknown):string {
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value)throw new HydrationError('Invalid hydration date.');
 return value;
}
export function hydrationId(value:unknown):string {
 if(typeof value!=='string'||!/^[a-zA-Z0-9_-]{1,128}$/.test(value))throw new HydrationError('Invalid hydration ID.');
 return value;
}
export function hydrationAmount(value:unknown):number {
 if(typeof value!=='number'||!Number.isInteger(value)||value<1||value>5000)throw new HydrationError('Enter 1–5000 whole millilitres.');
 return value;
}
export function assertHydrationOwner(owner:string,expected:unknown){if(expected!==owner)throw new HydrationError('Account changed. Reload hydration for the current account.',409);}
export async function loadHydrationDay(db:Database,owner:string,dateValue:unknown):Promise<HydrationDay>{
 const date=hydrationDate(dateValue);
 const result=await db.prepare('SELECT id,date,amount_ml FROM hydration_entries WHERE owner_id=? AND date=? AND deleted=0 ORDER BY id').bind(owner,date).all();
 const entries=(result.results as {id:string;date:string;amount_ml:number}[]).map(r=>({id:r.id,date:r.date,amountMl:r.amount_ml}));
 return {date,entries,totalMl:entries.reduce((n,e)=>n+e.amountMl,0)};
}
/** Immutable event IDs make retries safe. A tombstone also blocks delayed saves after deletion. */
export async function saveHydration(db:Database,owner:string,input:unknown):Promise<HydrationDay>{
 const v=input as Partial<HydrationEntry>|null;
 const id=hydrationId(v?.id),date=hydrationDate(v?.date),amount=hydrationAmount(v?.amountMl);
 await db.prepare('INSERT INTO hydration_entries(owner_id,id,date,amount_ml,deleted) VALUES(?,?,?,?,0) ON CONFLICT(owner_id,id) DO NOTHING').bind(owner,id,date,amount).run();
 const row=await db.prepare('SELECT date,amount_ml,deleted FROM hydration_entries WHERE owner_id=? AND id=?').bind(owner,id).first();
 if(!row||row.deleted||row.date!==date||row.amount_ml!==amount)throw new HydrationError('Hydration ID already used or deleted. Reload before retrying.',409);
 return loadHydrationDay(db,owner,date);
}
export async function deleteHydration(db:Database,owner:string,input:unknown):Promise<HydrationDay>{
 const v=input as Partial<HydrationEntry>|null;
 const id=hydrationId(v?.id),date=hydrationDate(v?.date);
 const result=await db.prepare('INSERT INTO hydration_entries(owner_id,id,date,amount_ml,deleted) VALUES(?,?,?,NULL,1) ON CONFLICT(owner_id,id) DO UPDATE SET deleted=1 WHERE hydration_entries.date=excluded.date').bind(owner,id,date).run();
 if(!result.meta.changes)throw new HydrationError('Hydration date does not match the original event.',409);
 return loadHydrationDay(db,owner,date);
}
