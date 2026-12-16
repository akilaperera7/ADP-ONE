'use client';
import React from 'react';
import {parseNumeric} from '@/lib/fitness/numeric';
import {AreaChart,Area,CartesianGrid,XAxis,YAxis,Tooltip,ResponsiveContainer} from 'recharts';
import {Progress} from '@/components/ui/progress';
import {Select,SelectTrigger,SelectContent,SelectItem,SelectValue} from '@/components/ui/select';
import {Dialog,DialogContent,DialogTitle,DialogHeader,DialogDescription} from '@/components/ui/dialog';
import {Empty,EmptyHeader,EmptyTitle,EmptyDescription} from '@/components/ui/empty';
import {formatNumber,shortDate} from '@/lib/fitness/model';
import {Plus,ChevronLeft,ChevronRight} from 'lucide-react';
export function Button({children,secondary=false,small=false,className='',...props}:React.ButtonHTMLAttributes<HTMLButtonElement>&{secondary?:boolean;small?:boolean}){return <button className={`btn ${secondary?'secondary':'primary'} ${small?'small':''} ${className}`} {...props}>{children}</button>;}
export function IconButton({children,label,...props}:React.ButtonHTMLAttributes<HTMLButtonElement>&{label:string}){return <button className="icon-btn" aria-label={label} title={label} {...props}>{children}</button>;}
export function Panel({children,className=''}:{children:React.ReactNode;className?:string}){return <section className={`panel ${className}`}>{children}</section>;}
export function PanelHead({title,kicker,action}:{title:string;kicker?:string;action?:React.ReactNode}){return <div className="panel-head"><div>{kicker&&<p className="eyebrow">{kicker}</p>}<h2>{title}</h2></div>{action}</div>;}
export function Pick({value,onChange,options,label,className=''}:{value:string;onChange:(v:string)=>void;options:{value:string;label:string}[];label:string;className?:string}){return <Select value={value} onValueChange={onChange}><SelectTrigger aria-label={label} className={`pick ${className}`}><SelectValue/></SelectTrigger><SelectContent>{options.map(o=><SelectItem value={o.value} key={o.value}>{o.label}</SelectItem>)}</SelectContent></Select>;}
function trackModalViewport(node: HTMLDivElement | null) {
  const viewport = window.visualViewport;
  if (!node || !viewport) return;

  // iOS can resize and pan the visual viewport while the layout viewport stays fixed.
  let height = viewport.height;
  const update = () => {
    const shrinking = viewport.height < height;
    height = viewport.height;
    node.style.setProperty('--fitness-viewport-top', `${viewport.offsetTop}px`);
    node.style.setProperty('--fitness-viewport-left', `${viewport.offsetLeft}px`);
    node.style.setProperty('--fitness-viewport-width', `${viewport.width}px`);
    node.style.setProperty('--fitness-viewport-height', `${height}px`);

    // Keep the focused field in the inner scroller as the keyboard covers the page.
    const focused = document.activeElement;
    if (!shrinking || !focused || !node.contains(focused)) return;
    const fields = focused.closest('.fitness-modal-fields');
    if (!fields) return;
    const field = focused.getBoundingClientRect();
    const visible = fields.getBoundingClientRect();
    if (field.bottom > visible.bottom) fields.scrollTop += field.bottom - visible.bottom + 8;
    else if (field.top < visible.top) fields.scrollTop += field.top - visible.top - 8;
  };
  update();
  viewport.addEventListener('resize', update);
  viewport.addEventListener('scroll', update);
  return () => {
    viewport.removeEventListener('resize', update);
    viewport.removeEventListener('scroll', update);
  };
}

export function Modal({open, onClose, title, description, children, wide = false, fixedActions = false, detail, figmaNode, parentLabel = 'Back', placement}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  wide?: boolean;
  fixedActions?: boolean;
  detail?: 'standard' | 'finance' | 'training' | 'nutrition';
  figmaNode?: string;
  parentLabel?: string;
  placement?: 'center' | 'responsive-sheet';
}) {
  const opener = React.useRef<HTMLElement | null>(null);
  const className = ['fitness-modal', wide && 'wide', fixedActions && 'fitness-modal-fixed-actions'].filter(Boolean).join(' ');
  return <Dialog open={open} onOpenChange={value => { if (!value) onClose(); }}>
    <DialogContent ref={fixedActions ? trackModalViewport : undefined} className={className}
      onOpenAutoFocus={()=>{opener.current=document.activeElement instanceof HTMLElement ? document.activeElement : null;}}
      onCloseAutoFocus={event=>{if(opener.current?.isConnected && opener.current!==document.body){event.preventDefault();opener.current.focus({preventScroll:true});}}}
      placement={placement ?? (fixedActions || detail === 'finance' || detail === 'nutrition' ? 'responsive-sheet' : 'center')}
      data-mobile-detail={detail} data-figma-node={figmaNode}>
      {detail && <div className="mobile-editor-brand">
        <span><img src="/assets/brand/l-prism-dark.svg" alt=""/>ADP One</span>
        <button type="button" onClick={onClose}>‹ {parentLabel}</button>
      </div>}
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description || 'Enter the details below.'}</DialogDescription>
      </DialogHeader>
      {children}
    </DialogContent>
  </Dialog>;
}
export function Field({label,children,hint}:{label:string;children:React.ReactNode;hint?:string}){return <label className="field"><span>{label}</span>{children}{hint&&<small>{hint}</small>}</label>;}
export function NumericInput({value,onChange,min=0,max=99999,optional=false,integer=false,...props}:{value:number|null;onChange:(n:number|null)=>void;min?:number;max?:number;optional?:boolean;integer?:boolean}&Omit<React.InputHTMLAttributes<HTMLInputElement>,'value'|'onChange'|'min'|'max'>){
 const [draft,setDraft]=React.useState(value===null?'':String(value));
 const ref=React.useRef<HTMLInputElement>(null),focused=React.useRef(false),emitted=React.useRef(value);
 const parsed=parseNumeric(draft,{min,max,optional,integer});
 React.useEffect(()=>{if(!focused.current&&value!==emitted.current){emitted.current=value;setDraft(value===null?'':String(value));}},[value]);
 React.useEffect(()=>{ref.current?.setCustomValidity(parsed.error);},[parsed.error]);
 return <input {...props} ref={ref} type="text" inputMode={integer?'numeric':'decimal'} autoComplete="off" spellCheck={false} required={!optional} value={draft} aria-invalid={!!parsed.error} onFocus={e=>{focused.current=true;props.onFocus?.(e);}} onBlur={e=>{focused.current=false;emitted.current=value;props.onBlur?.(e);}} onChange={e=>{const raw=e.target.value;setDraft(raw);const p=parseNumeric(raw,{min,max,optional,integer});e.target.setCustomValidity(p.error);emitted.current=p.value;onChange(p.value);}}/>;
}
export function NumberField({label,value,onChange,min=0,max=99999,step='any',optional=false,unit}:{label:string;value:number|null;onChange:(n:number|null)=>void;min?:number;max?:number;step?:string|number;optional?:boolean;unit?:string}){return <Field label={label}><div className="unit-input"><NumericInput value={value} onChange={onChange} min={min} max={max} optional={optional} integer={String(step)==='1'}/>{unit&&<span>{unit}</span>}</div></Field>;}
export function Blank({title,description,action}:{title:string;description:string;action?:React.ReactNode}){return <Empty className="blank"><EmptyHeader><EmptyTitle>{title}</EmptyTitle><EmptyDescription>{description}</EmptyDescription></EmptyHeader>{action}</Empty>;}
export function Macro({label,value,target,color='var(--green)'}:{label:string;value:number;target:number;color?:string}){
  return <div className="macro" style={{'--macro-color':color} as React.CSSProperties}>
    <div className="macro-heading">
      <span className="macro-label"><i aria-hidden="true"/>{label}</span>
      <div className="macro-readout">
        <span className="macro-amount mono"><b>{formatNumber(value,1)}</b><span className="macro-unit">g</span></span>
        <small className="macro-target">of {formatNumber(target,1)} g</small>
      </div>
    </div>
    <Progress value={Math.max(0,Math.min(100,target>0?value/target*100:0))} aria-label={`${label}: ${formatNumber(value,1)} of ${target} grams`} style={{'--progress-color':color} as React.CSSProperties}/>
  </div>;
}
export function Ring({value,total,size=140,children}:{value:number;total:number;size?:number;children:React.ReactNode}){
  const gradientId=`calorie-${React.useId().replace(/:/g,'')}`;
  const r=45;
  const c=2*Math.PI*r;
  return <div className="calorie-ring" style={{width:size,height:size}}>
    <svg viewBox="0 0 110 110" aria-hidden="true">
      <defs><linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stopColor="#9ADAC8"/><stop offset="100%" stopColor="#9ADAC8"/></linearGradient></defs>
      <circle cx="55" cy="55" r={r} fill="none" stroke="#30484e" strokeWidth="4"/>
      <circle cx="55" cy="55" r={r} fill="none" stroke={`url(#${gradientId})`} strokeWidth="4" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c*(1-Math.min(1,value/Math.max(1,total)))} transform="rotate(-90 55 55)"/>
    </svg>
    <div>{children}</div>
  </div>;
}
export function TrendChart({data,valueKey='value',color='var(--chart-1)',unit='',height=185}:{data:any[];valueKey?:string;color?:string;unit?:string;height?:number}){const id=React.useId().replace(/:/g,'');if(!data.length)return <Blank title="Your trend starts here" description="Log your first entry to see it on the chart."/>;return <div className="trend-chart" style={{height}} role="img" aria-label={`${data.length} entries; latest ${data.at(-1)[valueKey]} ${unit}`}><ResponsiveContainer width="100%" height="100%"><AreaChart data={data} margin={{top:20,left:0,right:12,bottom:0}}><defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity={.15}/><stop offset="100%" stopColor={color} stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="var(--chart-grid)" vertical={false} strokeDasharray="3 5"/><XAxis dataKey="date" tickFormatter={shortDate} minTickGap={50} tick={{fill:'var(--text-secondary)',fontSize:12}} axisLine={false} tickLine={false}/><YAxis domain={['auto','auto']} width={38} tick={{fill:'var(--text-secondary)',fontSize:12}} tickFormatter={v=>formatNumber(v,1)} axisLine={false} tickLine={false}/><Tooltip contentStyle={{background:'#17282D',border:'1px solid #3b5359',borderRadius:12,color:'#E7F2F2'}} labelFormatter={v=>shortDate(String(v))} formatter={(v:any)=>[`${formatNumber(Number(v),1)} ${unit}`,valueKey==='e1rm'?'Est. 1RM':valueKey==='volume'?'Volume':'Value']}/><Area type="monotone" dataKey={valueKey} stroke={color} strokeWidth={2} fill={`url(#${id})`} isAnimationActive={false} dot={data.length===1} activeDot={{r:4}}/></AreaChart></ResponsiveContainer></div>;}
export function DateControl({date,onChange,today}:{date:string;onChange:(v:string)=>void;today:string}){const shift=(n:number)=>{const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);onChange(d.toISOString().slice(0,10));};return <div className="date-control"><IconButton label="Previous day" onClick={()=>shift(-1)}><ChevronLeft size={16}/></IconButton><input aria-label="Selected date" type="date" value={date} max={today} onChange={e=>e.target.value&&onChange(e.target.value)}/><IconButton label="Next day" disabled={date>=today} onClick={()=>shift(1)}><ChevronRight size={16}/></IconButton></div>;}
export function AddButton({children,onClick}:{children:React.ReactNode;onClick:()=>void}){return <button className="text-action" onClick={onClick}><Plus size={16}/>{children}</button>;}
