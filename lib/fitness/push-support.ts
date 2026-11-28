export type PushEnvironment = {
 secure:boolean; ios:boolean; installed:boolean;
 serviceWorker:boolean; pushManager:boolean; notification:boolean;
 permission?:'default'|'denied'|'granted';
};
export type PushSupport = 'https-required'|'install-required'|'unsupported'|'denied'|'default'|'granted';
export function pushSupport(env:PushEnvironment):PushSupport {
 if(!env.secure)return 'https-required';
 if(env.ios&&!env.installed)return 'install-required';
 if(!env.serviceWorker||!env.pushManager||!env.notification)return 'unsupported';
 return env.permission==='granted'?'granted':env.permission==='denied'?'denied':'default';
}
export function canEnablePush(support:PushSupport|'checking'|'error',configured:boolean,hasKey:boolean):boolean {
 return configured&&hasKey&&(support==='default'||support==='granted');
}
