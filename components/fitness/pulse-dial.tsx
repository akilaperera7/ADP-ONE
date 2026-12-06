export function PulseDial({ratio,paused=false}:{ratio:number;paused?:boolean}){
 const count=20,center=105,radius=97,step=360/count;
 const amount=Math.max(0,Math.min(1,Number.isFinite(ratio)?ratio:0));
 const point=(angle:number)=>{const radians=angle*Math.PI/180;return [center+radius*Math.cos(radians),center+radius*Math.sin(radians)];};
 const arc=(start:number,end:number)=>{const a=point(start),b=point(end);return 'M '+a.join(' ')+' A 97 97 0 0 1 '+b.join(' ');};
 return <svg fill="none" strokeWidth="7" strokeLinecap="round" viewBox="0 0 210 210" aria-hidden="true" focusable="false">{Array.from({length:count},(_,i)=>{const start=-90+i*step+3.5,end=start+step-7,fill=Math.max(0,Math.min(1,amount*count-i));return <g key={i}><path d={arc(start,end)} stroke="var(--mobile-focus-track, var(--fm-border, #364456))"/>{fill>0&&<path d={arc(start,start+(end-start)*fill)} stroke={paused?'#b9a1ff':'#72dfdc'}/>}</g>;})}</svg>;
}
