'use client';
import {usePreviewDocumentStorage} from './staging-access-gate';
import {useEffect,useState} from 'react';
import {useFitness} from './store';
import {useAcademicDevicePreferences} from './academic-device-preferences';
import {discoverPreviewCourses,emptyCourse,parseCourseDocument,type CourseDocument} from '@/lib/fitness/preview-documents';
export const COURSE_CHANGED_EVENT='adp-course-changed';
const academicEventKinds=new Set(['Study','Lecture','Lab','Exam']);
const routineLabels=new Set(['gym','general study','morning routine','sleep','break','meals','other','timer only']);
export function useCourseIndex(){
 const previewStorage=usePreviewDocumentStorage();
 const {data,demo,account}=useFitness();
 const {value:{plans}}=useAcademicDevicePreferences(account?.id);
 // Session labels are free-form logging metadata, not evidence that a course exists.
 // Keep explicit course documents and existing plans; infer legacy subjects only from academic records.
 const inferred=[
  ...data.academicTasks.map(t=>t.subject),
  ...data.studyEvents.filter(e=>academicEventKinds.has(e.kind)).map(e=>e.subject),
 ].filter(s=>s.trim()&&!routineLabels.has(s.trim().toLowerCase()));
 const known=Array.from(new Set([...inferred,...Object.keys(plans)]));
 const subjectKey=JSON.stringify(known),identity=JSON.stringify([demo,account?.id,subjectKey]);
 const [state,setState]=useState<{identity:string;docs:Record<string,CourseDocument>;ready:boolean;error:string}>({identity:'',docs:{},ready:false,error:''});
 useEffect(()=>{let active=true;let controller:AbortController|undefined;let generation=0;
 const load=async()=>{const token=++generation;controller?.abort();const request=new AbortController();controller=request;setState({identity,docs:{},ready:false,error:''});try{
 let found:CourseDocument[]=[];if(demo)found=previewStorage?discoverPreviewCourses(previewStorage):[];else if(account){const r=await fetch('/api/courses',{cache:'no-store',signal:request.signal});if(!r.ok)throw Error('Course list could not be loaded.');const raw:unknown=await r.json();if(!raw||typeof raw!=='object'||!('courses' in raw)||!Array.isArray(raw.courses))throw Error('Unexpected course list.');for(const item of raw.courses){const doc=parseCourseDocument(item,item?.subject);if(!doc)throw Error('Some course documents could not be read.');found.push(doc);}}else return;
 const next:Record<string,CourseDocument>=Object.create(null);for(const d of found){if(Object.hasOwn(next,d.subject))throw Error('Duplicate course identity.');next[d.subject]=d;}for(const name of JSON.parse(subjectKey) as string[])if(!Object.hasOwn(next,name))next[name]=emptyCourse(name);
 if(active&&token===generation)setState({identity,docs:next,ready:true,error:''});
 }catch(e){if(active&&token===generation&&!request.signal.aborted)setState({identity,docs:{},ready:false,error:(e as Error).message});}};
 void load();window.addEventListener(COURSE_CHANGED_EVENT,load);return()=>{active=false;controller?.abort();window.removeEventListener(COURSE_CHANGED_EVENT,load);};},[identity,demo,account?.id,subjectKey]);
 const current:Pick<typeof state,'docs'|'ready'|'error'>=state.identity===identity?state:{docs:{},ready:false,error:''};
 return {...current,subjects:Array.from(new Set([...known,...Object.keys(current.docs)]))};
}

export type CourseIndex=ReturnType<typeof useCourseIndex>;
