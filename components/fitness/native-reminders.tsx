'use client';
import {useEffect, useState} from 'react';
import {widgetSummary} from '@/lib/fitness/widget-summary';
import {useFitness} from './store';

type NativeMessage = {action:'permission'} | {action:'widgets';summary:Record<string,string>} | {action:'replace';times:number[];sound:boolean};
function handler() {
  return (window as Window & {webkit?:{messageHandlers?:{adpReminders?:{postMessage:(value:NativeMessage)=>void}}}}).webkit?.messageHandlers?.adpReminders;
}

export function NativePermissionButton() {
  const [available,setAvailable] = useState(false);
  useEffect(() => setAvailable(!!handler()), []);
  return available ? <button className="fm-primary" onClick={() => handler()?.postMessage({action:'permission'})}>Allow iPhone lock-screen reminders</button> : null;
}

export function NativeReminderSync() {
  const {account,demo,data,ready} = useFitness();
  useEffect(() => {
    const device = handler();
    if (!device) return;
    const sync = () => device.postMessage({action:'widgets',summary:ready && !demo && account ? widgetSummary(data, Date.now()) : {}});
    sync();
    const timer = window.setInterval(sync, 60000);
    return () => window.clearInterval(timer);
  }, [ready, demo, account?.id, data]);
  useEffect(() => {
    const device = handler();
    if (!device || !ready) return;
    if (!account || demo) {
      device.postMessage({action:'replace',times:[],sound:false});
      return;
    }
    const controller = new AbortController();
    let generation = 0;
    const sync = async () => {
      const version = ++generation;
      try {
        const response = await fetch('/api/notifications?scope=device',{cache:'no-store',signal:controller.signal,headers:{'X-ADP-Expected-Account':account.id}});
        if (controller.signal.aborted || version !== generation) return;
        if (response.status === 401 || response.status === 409) {
          device.postMessage({action:'replace',times:[],sound:false});
          return;
        }
        if (!response.ok) return;
        const result = await response.json() as {times?: unknown;sound?: boolean};
        if (!controller.signal.aborted && version === generation && Array.isArray(result.times)) {
          device.postMessage({action:'replace',times:result.times.filter(Number.isFinite),sound:result.sound === true});
        }
      } catch { /* Keep the last confirmed schedule while the service is unavailable. */ }
    };
    void sync();
    const timer = window.setInterval(sync,60000);
    window.addEventListener('adp-notifications-changed',sync);
    document.addEventListener('visibilitychange',sync);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener('adp-notifications-changed',sync);
      document.removeEventListener('visibilitychange',sync);
    };
  },[account?.id,demo,data,ready]);
  return null;
}
