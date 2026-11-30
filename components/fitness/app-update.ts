'use client';

import {useEffect} from 'react';
import {toast} from 'sonner';
import {useStagingAccess} from './staging-access-gate';

const updateNoticeId = 'adp-app-update';

export function useAppUpdates() {
  const staging=useStagingAccess();
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !window.isSecureContext || !('serviceWorker' in navigator)) {
      if(staging)console.warn('ADP staging: service worker unavailable');
      return;
    }
    const diagnose=(phase:string)=>{if(staging&&!disposed){console.warn('ADP staging: service worker '+phase+' failed');toast.error('Staging service worker could not be verified.',{id:'adp-staging-sw'});}};

    let disposed = false;
    let registration:ServiceWorkerRegistration|undefined;
    let previousController = navigator.serviceWorker.controller;

    const onControllerChange = () => {
      const controller = navigator.serviceWorker.controller;
      const isUpdate = !!previousController && !!controller && controller !== previousController;
      previousController = controller;
      if (!isUpdate) return;
      toast.info('An update is ready. Save any open edits, then refresh.', {
        id:updateNoticeId,
        duration:Infinity,
        action:{label:'Refresh', onClick:() => window.location.reload()},
      });
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && registration) void registration.update().catch(() => diagnose('update'));
    };

    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    document.addEventListener('visibilitychange', onVisibilityChange);
    void navigator.serviceWorker.register('/sw.js', {updateViaCache:'none'}).then(value => {
      if (!disposed) registration = value;
    }).catch(() => diagnose('registration'));

    return () => {
      disposed = true;
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      toast.dismiss(updateNoticeId);
    };
  }, [staging]);
}
