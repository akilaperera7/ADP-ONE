'use client';
import {useEffect,useState} from 'react';
import {dayKey} from '@/lib/fitness/model';
/** Use the account timezone, including when the tab stays open overnight. */
export function useProfileDay(zone:string){
 const [now,setNow]=useState(Date.now);
 useEffect(()=>{const update=()=>setNow(Date.now());update();const timer=window.setInterval(update,30000);window.addEventListener('focus',update);document.addEventListener('visibilitychange',update);return()=>{window.clearInterval(timer);window.removeEventListener('focus',update);document.removeEventListener('visibilitychange',update);};},[]);
 return dayKey(new Date(now),zone);
}
