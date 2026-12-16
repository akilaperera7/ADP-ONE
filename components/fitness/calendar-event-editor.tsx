'use client';
import React,{useState} from 'react';
import {Copy,Trash2} from 'lucide-react';
import {toast} from 'sonner';
import {StudyEvent,SUBJECTS,SUBJECT_COLORS} from '@/lib/fitness/academics';
import {shiftDay,uid} from '@/lib/fitness/model';
import {calendarDraftError,changeEventDate,overlappingEvents} from '@/lib/fitness/calendar';
import {useFitness} from './store';
import {Button,Modal,Field} from './common';
export default function CalendarEventEditor({event,close}:{event:StudyEvent;close:()=>void}){
 const {save,remove,data,busy,demo}=useFitness();const [draft,setDraft]=useState({...event});const listId=React.useId();
 const originalEvent=data.studyEvents.find(e=>e.id===draft.id);
 const exists=!!originalEvent;
 const [failure,setFailure]=useState('');
 const zone=data.targets.timezone;
 const crossesMidnight=draft.startTime&&draft.endTime&&draft.endTime<draft.startTime&&(!draft.endDate||draft.endDate===draft.date);
 const error=calendarDraftError(draft,data.targets.timezone);
 const invalid=!!error;

 return <Modal fixedActions placement="responsive-sheet" detail="standard" figmaNode={exists?undefined:draft.kind==='Exam'?'10:1447':'7:857'} parentLabel="Calendar" open onClose={()=>{if(!busy)close();}} title={exists?'Edit calendar event':'New calendar event'} description={`${zone}${originalEvent?.repeat==='weekly'?' · Edits affect the whole series.':''}`}>
  <form className="fitness-modal-form calendar-editor" onSubmit={async e=>{e.preventDefault();if(invalid||busy)return;setFailure('');const collisions=overlappingEvents(draft,data.studyEvents,data.targets.timezone);if(collisions.length&&!window.confirm('This overlaps '+collisions.map(x=>x.title).join(', ')+'. Save anyway?'))return;if(originalEvent?.repeat==='weekly'&&draft.repeat==='none'&&!window.confirm('Stop this weekly series? Only the event on the selected start date will remain.'))return;if(await save('studyEvents',{...draft,repeatUntil:draft.repeat==='none'?'':draft.repeatUntil})){toast.success(demo?'Event updated in preview':'Event saved');close();}else setFailure('Event not saved. Check your connection and try again.')}}>
   <div className="fitness-modal-fields">
   <Field label="Title"><input autoFocus required maxLength={250} value={draft.title} placeholder="What are you making time for?" onChange={e=>setDraft({...draft,title:e.target.value})}/></Field>
   <div className="form-grid"><Field label="Subject / topic"><input required list={listId} maxLength={120} value={draft.subject} onChange={e=>setDraft({...draft,subject:e.target.value})}/><datalist id={listId}>{SUBJECTS.map(s=><option key={s} value={s}/>)}</datalist></Field><Field label="Event type"><select value={draft.kind} onChange={e=>setDraft({...draft,kind:e.target.value as StudyEvent['kind']})}>{['Study','Lecture','Lab','Exam','Personal','Gym','Library','Deadline'].map(k=><option key={k}>{k}</option>)}</select></Field><Field label="Date"><input type="date" required value={draft.date} onChange={e=>setDraft(changeEventDate(draft,e.target.value))}/></Field><Field label="End date"><input type="date" required min={draft.date} value={draft.endDate||draft.date} onChange={e=>setDraft({...draft,endDate:e.target.value})}/></Field><Field label="Repeat"><select value={draft.repeat} onChange={e=>setDraft({...draft,repeat:e.target.value as StudyEvent['repeat']})}><option value="none">Does not repeat</option><option value="weekly">Every week</option></select></Field><Field label="Start time"><input type="time" required value={draft.startTime} onChange={e=>setDraft({...draft,startTime:e.target.value})}/></Field><Field label="End time">{draft.endTime==='24:00'?<input readOnly value="24:00 (midnight)"/>:<input type="time" required value={draft.endTime} onChange={e=>setDraft({...draft,endTime:e.target.value})}/>}</Field>{draft.repeat==='weekly'&&<Field label="Repeat until (optional)"><input type="date" min={draft.date} value={draft.repeatUntil} onChange={e=>setDraft({...draft,repeatUntil:e.target.value})}/></Field>}</div>
   {crossesMidnight&&<button type="button" className="calendar-next-day" onClick={()=>setDraft({...draft,endDate:shiftDay(draft.date,1)})}>End tomorrow at {draft.endTime}</button>}
   <label className="calendar-midnight" style={{display:'flex',alignItems:'center',gap:8,fontSize:12,margin:'12px 0'}}><input type="checkbox" checked={draft.endTime==='24:00'} onChange={e=>setDraft({...draft,endTime:e.target.checked?'24:00':'23:59'})}/>End at midnight (24:00)</label>
   <fieldset className="planner-colours"><legend>Event colour</legend><button type="button" aria-pressed={!draft.color} onClick={()=>setDraft({...draft,color:''})}>Subject default</button>{SUBJECT_COLORS.map((color,i)=><button key={color} type="button" aria-label={['Blue','Lavender','Amber','Mint','Rose','Olive','Slate'][i]} aria-pressed={draft.color===color} className="colour-dot" style={{'--event-colour':color} as React.CSSProperties} onClick={()=>setDraft({...draft,color})}/>)}</fieldset>
   <Field label="Location"><input maxLength={250} value={draft.location||''} onChange={e=>setDraft({...draft,location:e.target.value})}/></Field><Field label="Reminder"><select value={draft.reminderMinutes??'default'} onChange={e=>setDraft({...draft,reminderMinutes:e.target.value==='default'?null:Number(e.target.value)})}><option value="default">Use account preferences</option><option value="-1">No reminder</option>{[5,10,15,30,60].map(n=><option key={n} value={n}>{n} minutes before</option>)}</select></Field><p className="method-note">External alerts require opt-in from Notifications. Weekly edits apply to the whole series. If either endpoint falls in a missing daylight-saving hour, that occurrence is skipped; repeated local times use the earlier instant.</p>
   <Field label="Notes"><textarea maxLength={2000} value={draft.notes} onChange={e=>setDraft({...draft,notes:e.target.value})} placeholder="Topics to cover, room, or details…"/></Field>
   {invalid&&draft.title&&<p className="form-error" role="alert">{error}</p>}
   </div>
   {failure&&<p className="form-error" role="alert">{failure}</p>}
   <div className="form-actions planner-editor-actions">{exists&&<><Button secondary type="button" disabled={busy} onClick={async()=>{if(!window.confirm(originalEvent?.repeat==='weekly'?'Delete this entire weekly series?':'Delete this event?'))return;if(await remove('studyEvents',draft.id)){const original=data.studyEvents.find(e=>e.id===draft.id)!;toast.success('Event deleted',{action:{label:'Undo',onClick:()=>void save('studyEvents',original)}});close();}else setFailure('Could not delete the event. Please retry.')}}><Trash2 size={15}/>Delete</Button><Button secondary type="button" disabled={busy} onClick={()=>setDraft({...draft,id:uid(),title:draft.title.slice(0,243)+' (copy)'})}><Copy size={15}/>Duplicate</Button></>}<Button secondary type="button" disabled={busy} onClick={close}>Cancel</Button><Button type="submit" disabled={busy||invalid}>{busy?'Saving…':'Save event'}</Button></div>
  </form>
 </Modal>;
}
