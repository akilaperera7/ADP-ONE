// A separate Durable Object for each authenticated account and subscribed device;
// one alarm, one bounded record, no new D1 tables.
export function createFocusTimerAlarm(Base,application) {
  return class extends Base {
    constructor(state,env) {
      super(state,env);
      this.storage=state.storage;
      this.bindings=env;
    }
    async transition(next) {
      if(this.bindings.FOCUS_ALERTS_ENABLED!=='1')throw new Error('Focus timer alerts disabled.');
      return this.storage.transaction(async txn=>{
        const current=await txn.get('transition');
        // Keep the latest revision even after cancel/delivery, so an out-of-order start
        // can't rearm it. Equality is a no-op (repeat request).
        if(current&&current.revision>=next.revision) {
          return {armed:!!current.deadline&&current.sessionId===next.sessionId};
        }
        await txn.put('transition',next);
        if(next.deadline) await txn.setAlarm(next.deadline);
        else await txn.deleteAlarm();
        return {armed:!!next.deadline};
      });
    }
    async alarm() {
      const env=this.bindings;
      if(env.FOCUS_ALERTS_ENABLED!=='1'||!env.REMINDER_SECRET||!env.APP_ORIGIN)return;
      const job=await this.storage.transaction(async txn=>{
        const current=await txn.get('transition');
        if(!current?.deadline)return;
        if(current.deadline>Date.now()) {
          await txn.setAlarm(current.deadline);
          return;
        }
        // Claim before calling a push service: retries must not duplicate a lock-screen alert.
        await txn.put('transition',{revision:current.revision});
        return current;
      });
      if(!job)return;
      // Do not use the public ingress or transfer the secret to a remote host.
      const reply=await application.fetch(new Request(new URL('/api/focus-alert-delivery',env.APP_ORIGIN),{
        method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+env.REMINDER_SECRET},
        body:JSON.stringify({owner:job.owner,device:job.device,deadline:job.deadline}),
      }),env,{waitUntil:promise=>this.ctx.waitUntil(promise)});
      await reply.body?.cancel();
      if(!reply.ok)throw new Error('Focus timer alert failed with status '+reply.status);
    }
  };
}
