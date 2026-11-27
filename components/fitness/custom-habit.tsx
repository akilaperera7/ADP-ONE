'use client';
import {FormEvent,useState} from 'react';
import {Button,Field,Modal} from './common';
import {dayKey,uid,type HabitDefinition} from '@/lib/fitness/model';
import {useFitness} from './store';

export function AddHabit() {
  const {data,save,busy}=useFitness();
  const [open,setOpen]=useState(false);
  const [id,setId]=useState('');
  const [error,setError]=useState('');
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(busy)return;
    const form=new FormData(event.currentTarget);
    const habit:HabitDefinition={
      id:`custom-${id}`, label:String(form.get('name')).trim(),
      period:form.get('period') as HabitDefinition['period'], target:Number(form.get('target')),
      unit:String(form.get('unit')).trim(), startDate:dayKey(new Date(),data.targets.timezone)
    };
    if(!habit.label||!habit.unit||!Number.isInteger(habit.target)||habit.target<1||habit.target>100000){setError('Enter a name, unit and whole-number target from 1 to 100,000.');return;}
    setError('');
    if (await save('customHabits',habit)) setOpen(false);else setError('Could not save habit. Your input is kept; retry.');
  }
  return <><button className="fm-primary" onClick={()=>{setId(uid());setError('');setOpen(true);}}>+ Add habit</button>
    <Modal detail="standard" figmaNode="10:1362" parentLabel="Habits" open={open} onClose={()=>{if(!busy)setOpen(false);}} title="Add habit" description="Set a repeatable goal.">
      {open&&<form onSubmit={submit}><Field label="Habit name"><input required name="name" maxLength={100}/></Field>
        <Field label="Time of day"><select name="period">{['Morning','Daytime','Evening'].map(value=><option key={value}>{value}</option>)}</select></Field>
        <Field label="Completion target"><input name="target" type="number" min="1" max="100000" defaultValue="1" required/></Field>
        <Field label="Unit"><input name="unit" maxLength={24} defaultValue="times" required/></Field>
        {error&&<p role="alert" className="form-error">{error}</p>}<div className="form-actions"><Button secondary type="button" disabled={busy} onClick={()=>setOpen(false)}>Cancel</Button><Button type="submit" disabled={busy}>Save habit</Button></div>
      </form>}
    </Modal></>;
}
