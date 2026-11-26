/** One active course editor per app shell. The shell must call the exported
 * guards before routing, including its hashchange handler. */
export type NoteDraft={id:string;title:string;body:string};
export function hasUnsavedNotes(legacy:string,savedLegacy:string,draft:NoteDraft|null,savedNotes:readonly NoteDraft[]=[]){
 if(legacy!==savedLegacy)return true;
 if(!draft)return false;
 const original=savedNotes.find(n=>n.id===draft.id);
 return original?draft.title!==original.title||draft.body!==original.body:!!(draft.title||draft.body);
}
export function allowCourseLeave(state:{dirty:boolean;saving:boolean},confirmDiscard:()=>boolean,discard:()=>void){
 if(state.saving)return false;
 if(!state.dirty)return true;
 if(!confirmDiscard())return false;
 discard();return true;
}
export function createCourseNavigationGuard(initialHash:string,allow:()=>boolean){
 let acceptedHash=initialHash;
 return {get acceptedHash(){return acceptedHash;},check(nextHash:string){if(nextHash===acceptedHash)return true;if(!allow())return false;acceptedHash=nextHash;return true;}};
}
type Guard=ReturnType<typeof createCourseNavigationGuard>;
let activeGuard:Guard|undefined;
export function registerCourseNavigationGuard(hash:string,allow:()=>boolean){const guard=createCourseNavigationGuard(hash,allow);activeGuard=guard;return ()=>{if(activeGuard===guard)activeGuard=undefined;};}
export function guardCourseNavigation(nextHash:string){const hash=nextHash.startsWith('#')?nextHash:'#'+nextHash;return activeGuard?.check(hash)??true;}
/** Hash navigation cannot be cancelled after the event. Restore the accepted
 * URL synchronously before shell/subject state is updated. replaceState does
 * not dispatch a second hashchange. Cancellation may replace a history entry. */
export function guardCourseHashChange(){if(!activeGuard||activeGuard.check(window.location.hash))return true;window.history.replaceState(window.history.state,'',window.location.pathname+window.location.search+activeGuard.acceptedHash);return false;}
