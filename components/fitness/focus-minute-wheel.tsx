'use client';
import {useEffect,useRef,useState} from 'react';
const HEIGHT=36,MAX=120;
const clamp=(value:number)=>Math.max(1,Math.min(MAX,value));
export function FocusMinuteWheel({minutes,onChange}:{minutes:number;onChange:(n:number)=>void}){
 const ref=useRef<HTMLDivElement>(null),timer=useRef<number|undefined>(undefined),initial=useRef(clamp(minutes));
 const [selected,setSelected]=useState(clamp(minutes)),id=useRef('focus-minute');
 useEffect(()=>{const el=ref.current;if(el)el.scrollTop=(initial.current-1)*HEIGHT;return()=>window.clearTimeout(timer.current);},[]);
 useEffect(()=>{const el=ref.current;if(!el)return;const at=clamp(minutes);if(Math.abs(el.scrollTop-(at-1)*HEIGHT)>HEIGHT/2){el.scrollTop=(at-1)*HEIGHT;setSelected(at);}},[minutes]);
 const select=(value:number)=>{const at=clamp(value);if(ref.current)ref.current.scrollTop=(at-1)*HEIGHT;setSelected(at);onChange(at);};
 return <div className="mobile-focus-wheel-frame"><div ref={ref} className="mobile-focus-wheel" tabIndex={0} role="listbox" aria-label="Session length in minutes" aria-activedescendant={id.current+'-'+selected} onKeyDown={e=>{const target=e.key==='ArrowDown'?selected+1:e.key==='ArrowUp'?selected-1:e.key==='Home'?1:e.key==='End'?MAX:null;if(target!==null){e.preventDefault();select(target);}}} onScroll={()=>{const at=clamp(Math.round((ref.current?.scrollTop??0)/HEIGHT)+1);setSelected(at);window.clearTimeout(timer.current);timer.current=window.setTimeout(()=>onChange(at),100);}}>{Array.from({length:MAX},(_,i)=>i+1).map(n=><div key={n} role="option" aria-selected={n===selected} id={id.current+'-'+n} className="mobile-focus-wheel-option" onClick={()=>select(n)}>{String(n).padStart(2,'0')} <small>min</small></div>)}</div></div>;
}
