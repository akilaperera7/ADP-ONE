'use client';
import React from 'react';
import type {CourseDocument} from '@/lib/fitness/preview-documents';
import type {NoteDraft} from '@/lib/fitness/course-navigation';
import styles from './course-detail.module.css';

type Props={course:CourseDocument;demo:boolean;saving:boolean;conflict:boolean;draft:NoteDraft|null;legacyOpen:boolean;legacyText:string;onOpen:(note:NoteDraft)=>void;onNew:()=>void;onLegacy:()=>void;onDraft:(note:NoteDraft)=>void;onLegacyText:(text:string)=>void;onSaveDraft:()=>void;onSaveLegacy:()=>void;onClose:()=>void;};

/** Presentation only: CourseEditor owns the revision, draft and navigation guard. */
export function CourseNotes({course,demo,saving,conflict,draft,legacyOpen,legacyText,onOpen,onNew,onLegacy,onDraft,onLegacyText,onSaveDraft,onSaveLegacy,onClose}:Props){
 const rows=course.titledNotes??[],editing=!!draft||legacyOpen,existing=!!draft&&rows.some(n=>n.id===draft.id);
 return <div className={styles.notesLayout} data-note-view={legacyOpen?'legacy-editing':draft?'editing':'collapsed'}>
  <section className={styles.card} aria-label="Course notes list">
   <div className={styles.heading}><h2>Course notes</h2><small>{demo?'Demo':'Saved notes'}</small></div>
   {rows.length?rows.map(n=><button type="button" className={`${styles.detailRow} ${styles.noteRow}`} key={n.id} aria-expanded={draft?.id===n.id} disabled={saving||draft?.id===n.id} onClick={()=>onOpen(n)}><span><strong>{n.title}</strong><small>{n.body.trim()||'Empty note'}</small></span><b aria-hidden="true">›</b></button>):<p className={styles.muted}>No titled notes yet.</p>}
   <button type="button" className={`${styles.detailRow} ${styles.noteRow} ${styles.legacyRow}`} aria-expanded={legacyOpen} disabled={saving||legacyOpen} onClick={onLegacy}><span><strong>Original notes</strong><small>{course.notes.trim()||'Legacy course notes · Add notes'}</small></span><b aria-hidden="true">›</b></button>
  </section>
  {!editing&&<button className={styles.primary} type="button" disabled={saving||conflict} onClick={onNew}>+ New note</button>}
  {draft&&<form className={styles.noteForm} onSubmit={e=>{e.preventDefault();onSaveDraft();}}>
   <section className={styles.card}><h2>{existing?'Edit note':'New note'}</h2><p className={styles.muted}>Enter a title and your own notes.</p>
    <label className={styles.noteField}>Note title<input value={draft.title} maxLength={200} required disabled={saving||conflict} onChange={e=>onDraft({...draft,title:e.target.value})}/></label>
    <label className={styles.noteField}>Note body<textarea rows={4} value={draft.body} maxLength={30000} disabled={saving||conflict} onChange={e=>onDraft({...draft,body:e.target.value})}/></label>
   </section>
   <button className={styles.primary} disabled={saving||conflict||!draft.title.trim()}>Save titled note</button><button className={styles.noteCancel} type="button" disabled={saving} onClick={onClose}>Cancel editing</button>
  </form>}
  {legacyOpen&&<form className={styles.noteForm} onSubmit={e=>{e.preventDefault();onSaveLegacy();}}>
   <section className={styles.card}><h2>Original notes</h2><label className={styles.noteField}>Course notes<textarea aria-label="Course notes" rows={4} maxLength={30000} value={legacyText} disabled={saving||conflict} onChange={e=>onLegacyText(e.target.value)}/></label>{legacyText!==course.notes&&<p className={styles.muted}>Unsaved notes</p>}</section>
   <button className={styles.primary} disabled={saving||conflict||legacyText===course.notes}>Save notes</button><button className={styles.noteCancel} type="button" disabled={saving} onClick={onClose}>Cancel editing</button>
  </form>}
 </div>;
}
