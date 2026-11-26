/** Session-scoped, explicitly demo-only documents. Never use for authenticated data. */
export const previewDocumentKey=(kind:'finance'|'course',subject='')=>`adp-preview-document-v1:${kind}:${encodeURIComponent(subject)}`;
export function readPreviewDocument<T>(storage:Pick<Storage,'getItem'>|undefined,key:string,validate:(value:unknown)=>T|undefined):T|undefined{
 try { const raw=storage?.getItem(key); return raw==null?undefined:validate(JSON.parse(raw)); } catch { return undefined; }
}
export function writePreviewDocument<T>(storage:Pick<Storage,'setItem'>|undefined,key:string,value:T):boolean{
 try { if(!storage)return false; storage.setItem(key,JSON.stringify(value));return true; }catch{return false;}
}
export const RESOURCE_CATEGORIES=['Lecture material','Past exams','Lab material','Other'] as const;
export type ResourceCategory=typeof RESOURCE_CATEGORIES[number];
export type CourseDocument={subject:string;revision:number;notes:string;topics:{id:string;title:string;done:boolean;progress?:number}[];resources:{id:string;title:string;url:string;category?:ResourceCategory}[];titledNotes?:{id:string;title:string;body:string}[];credits?:number;weeklyGoalMinutes?:number};
export function topicProgress(t:CourseDocument['topics'][number]){return t.progress??(t.done?100:0);}
export function courseProgress(topics:CourseDocument['topics']){return topics.length?topics.reduce((n,t)=>n+topicProgress(t),0)/topics.length:0;}
export function setTopicProgress(c:CourseDocument,id:string,progress:number):CourseDocument{if(!Number.isInteger(progress)||progress<0||progress>100||!c.topics.some(t=>t.id===id))throw Error('Invalid topic progress.');return {...c,topics:c.topics.map(t=>t.id===id?{...t,progress,done:progress===100}:t)};}
export function upsertCourseNote(c:CourseDocument,note:NonNullable<CourseDocument['titledNotes']>[number],editId=''):CourseDocument{const rows=c.titledNotes??[];if(editId&&!rows.some(n=>n.id===editId))throw Error('Note no longer exists.');if(!editId&&rows.some(n=>n.id===note.id))throw Error('Duplicate note.');const next={...c,titledNotes:editId?rows.map(n=>n.id===editId?{...note,id:editId}:n):[...rows,note]};if(!parseCourseDocument(next,c.subject))throw Error('Check note title and length.');return next;}
export function discoverPreviewCourses(storage:Pick<Storage,'getItem'|'key'|'length'>):CourseDocument[]{const prefix=previewDocumentKey('course');const docs:CourseDocument[]=[];try{for(let i=0;i<storage.length;i++){const k=storage.key(i);if(!k?.startsWith(prefix)||k===prefix)continue;try{const subject=decodeURIComponent(k.slice(prefix.length)),doc=readPreviewDocument(storage,k,v=>parseCourseDocument(v,subject));if(doc)docs.push(doc);}catch{/* skip invalid key */}}}catch{/* storage unavailable */}return docs;}

export const emptyCourse=(subject:string):CourseDocument=>({subject,revision:0,notes:'',topics:[],resources:[]});
export function validResourceUrl(value:string){try{const u=new URL(value);return value.length<=2048&&['http:','https:'].includes(u.protocol)&&!!u.hostname&&!u.username&&!u.password;}catch{return false;}}
export function parseCourseDocument(value:unknown,subject:string):CourseDocument|undefined{
 if(!value||typeof value!=='object')return;
 const c=value as CourseDocument;
 const text=(s:unknown,max:number)=>typeof s==='string'&&s.trim().length>0&&s.length<=max;
 if(!text(subject,150)||c.subject!==subject||!Number.isSafeInteger(c.revision)||c.revision<0||typeof c.notes!=='string'||c.notes.length>30000||!Array.isArray(c.topics)||c.topics.length>300||!Array.isArray(c.resources)||c.resources.length>100)return;
 if(!c.topics.every(t=>t&&text(t.id,100)&&text(t.title,200)&&typeof t.done==='boolean'&&(t.progress===undefined||Number.isInteger(t.progress)&&t.progress>=0&&t.progress<=100&&t.done===(t.progress===100)))||!c.resources.every(r=>r&&text(r.id,100)&&text(r.title,200)&&typeof r.url==='string'&&validResourceUrl(r.url)&&(r.category===undefined||RESOURCE_CATEGORIES.includes(r.category))))return;
 if(new Set(c.topics.map(t=>t.id)).size!==c.topics.length||new Set(c.resources.map(r=>r.id)).size!==c.resources.length)return;
 if(c.titledNotes!==undefined&&(!Array.isArray(c.titledNotes)||c.titledNotes.length>100||!c.titledNotes.every(n=>n&&text(n.id,100)&&text(n.title,200)&&typeof n.body==='string'&&n.body.length<=30000)||new Set(c.titledNotes.map(n=>n.id)).size!==c.titledNotes.length||c.titledNotes.reduce((total,n)=>total+n.body.length,0)>60000))return;
 if(c.credits!==undefined&&(!Number.isFinite(c.credits)||c.credits<0||c.credits>120))return;
 if(c.weeklyGoalMinutes!==undefined&&(!Number.isInteger(c.weeklyGoalMinutes)||c.weeklyGoalMinutes<0||c.weeklyGoalMinutes>10080))return;
 return c;
}

/** Safely read the optional error message from an untrusted JSON response. */
export function courseResponseError(value:unknown,fallback:string):string{
 if(value!==null&&typeof value==='object'&&'error' in value&&typeof value.error==='string'&&value.error.trim())return value.error;
 return fallback;
}
