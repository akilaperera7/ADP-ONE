'use client';
import {useSyncExternalStore} from 'react';

const query='(min-width:1024px)';
function subscribe(update:()=>void){
  const media=matchMedia(query);
  media.addEventListener('change',update);
  return ()=>media.removeEventListener('change',update);
}
export function useDesktop(){
  return useSyncExternalStore(subscribe,()=>matchMedia(query).matches,()=>false);
}
