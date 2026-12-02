'use client';
import React,{useEffect,useRef,useState} from 'react';
import {Button,Field} from './common';
import {useFitness} from './store';
import {dayKey} from '@/lib/fitness/model';
import {draftExport,draftInstructions,draftModules,parseDraft,reviewReferences,saveDraft,
  type DraftModule,type ReviewedDraft} from '@/lib/fitness/chatgpt-draft';

export default function ChatGPTDrafts() {
  const {account,demo,data,openAuth,refresh} = useFitness();
  if (demo || !account) return <Button onClick={openAuth}>Sign in to use ChatGPT drafts</Button>;
  return <DraftPanel key={account.id} owner={account.id} email={account.email} data={data} refresh={refresh}/>;
}

function DraftPanel({owner,email,data,refresh}:{
  owner:string;email:string;data:ReturnType<typeof useFitness>['data'];refresh:()=>Promise<void>
}) {
  const timezone = data.targets.timezone;
  const [module,setModule] = useState<DraftModule>('nutrition');
  const [date,setDate] = useState(()=>dayKey(new Date(),timezone));
  const [input,setInput] = useState('');
  const [output,setOutput] = useState('');
  const [review,setReview] = useState<{draft:ReviewedDraft;references:object}|null>(null);
  const [pending,setPending] = useState(false);
  const [message,setMessage] = useState('');
  const activity = useRef<AbortController|null>(null);
  useEffect(()=>()=>activity.current?.abort(),[]);
  async function run(work:(signal:AbortSignal)=>Promise<void>) {
    if (activity.current) return;
    const controller = new AbortController();
    activity.current = controller;
    setPending(true);
    setMessage('');
    try { await work(controller.signal); }
    catch (error) {
      if (!controller.signal.aborted) setMessage(error instanceof Error ? error.message : 'ADP One could not confirm the request.');
    } finally {
      activity.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }
  return <section className="settings-theme-card">
    <strong>ChatGPT drafts</strong>
    <p>ADP One account: {email}</p>
    <p>Copy a template or a one-day export into ChatGPT. Paste one draft back here and review it before saving. Only share records you want ChatGPT to see.</p>
    <Field label="Module"><select value={module} disabled={pending} onChange={event=>{setModule(event.target.value as DraftModule);setOutput('');}}>
      {draftModules.map(name=><option key={name}>{name}</option>)}
    </select></Field>
    <Field label="Date"><input type="date" value={date} disabled={pending} onChange={event=>{setDate(event.target.value);setOutput('');}}/></Field>
    <p>Ask ChatGPT to fill in details using these fields and return one JSON object. Keep the draft ID, ask about missing values, and use only IDs from the export.</p>
    <p>{draftInstructions[module]}</p>
    <Button secondary disabled={pending||!date} onClick={()=>setOutput(JSON.stringify({
      version:1,draftId:crypto.randomUUID(),module,date,timezone,details:{}
    },null,2))}>Create draft template</Button>
    <Button secondary disabled={pending||!date} onClick={()=>void run(async signal=>{
      const records = await draftExport(module,date,owner,signal);
      if (!signal.aborted) setOutput(JSON.stringify({module,date,timezone,...records},null,2));
    })}>Prepare selected export</Button>
    {output&&<Field label="Copy to ChatGPT"><textarea readOnly value={output} rows={6}/></Field>}
    <Field label="Paste draft JSON"><textarea value={input} rows={6} maxLength={12000} disabled={pending}
      onChange={event=>{setInput(event.target.value);setReview(null);setMessage('');}}/></Field>
    <Button secondary disabled={pending||!input.trim()} onClick={()=>void run(async signal=>{
      setReview(null);
      const draft = await parseDraft(input,timezone,owner);
      const references = await reviewReferences(draft,data,owner,signal);
      if (!signal.aborted) setReview({draft,references});
    })}>Review draft</Button>
    {review&&<section aria-label="Draft review">
      <h2>Review {review.draft.module} for {email}</h2>
      <p>{review.draft.date} · {timezone}</p>
      <dl>{Object.entries({...review.draft.details,...review.references}).map(([label,value])=>
        <React.Fragment key={label}><dt>{label}</dt><dd style={{overflowWrap:'anywhere'}}>{typeof value==='object'?JSON.stringify(value):String(value)}</dd></React.Fragment>)}</dl>
      <Button disabled={pending} onClick={()=>void run(async signal=>{
        const receipt = await saveDraft(review.draft,owner,signal);
        if (signal.aborted) return;
        setReview(null);
        setInput('');
        setMessage('Confirmed in '+email+' · '+receipt.date+' · '+receipt.id);
        setOutput(JSON.stringify({module:review.draft.module,...receipt},null,2));
        void refresh();
      })}>Confirm and save</Button>
    </section>}
    {message&&<p role="status" style={{overflowWrap:'anywhere'}}>{message}</p>}
  </section>;
}
