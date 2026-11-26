'use client';

import {useEffect} from 'react';
import {toast} from 'sonner';

const updateNoticeId = 'adp-app-update';

export function useAppUpdates() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !window.isSecureContext || !('serviceWorker' in navigator)) return;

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
      if (document.visibilityState === 'visible' && registration) void registration.update().catch(() => {});
    };

    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    document.addEventListener('visibilitychange', onVisibilityChange);
    void navigator.serviceWorker.register('/sw.js', {updateViaCache:'none'}).then(value => {
      if (!disposed) registration = value;
    }).catch(() => {});

    return () => {
      disposed = true;
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      toast.dismiss(updateNoticeId);
    };
  }, []);
}
