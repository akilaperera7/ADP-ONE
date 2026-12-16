import {Activity, Dumbbell, Utensils} from 'lucide-react';
import styles from './training-navigation.module.css';

function StepOnScale({size=17}:{size?:number}) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="4" width="18" height="16" rx="4"/>
    <path d="M8 9a4 4 0 0 1 8 0v2H8zM12 10l2-2"/>
  </svg>;
}

const destinations = [
  {label:'Nutrition', route:'nutrition', icon:Utensils, pages:['nutrition','nutrition-log','nutrition-nutrients']},
  {label:'Workouts', route:'training-tools', icon:Dumbbell, pages:['training-tools','training-history','training-week','workout','cardio']},
  {label:'Weight', route:'body-weight', icon:StepOnScale, pages:['body-weight']},
  {label:'Strength', route:'progress', icon:Activity, pages:['progress']},
];

export function trainingDestination(page:string) {
  return destinations.find(destination=>destination.pages.includes(page));
}

export function trainingHref(route:string) {
  const [page, query] = route.split('?');
  if (!trainingDestination(page)) return route;
  const params = new URLSearchParams(query);
  params.set('from','training');
  return page+'?'+params.toString();
}

export function TrainingNavigation({page}:{page:string}) {
  const current = trainingDestination(page);
  return <div className={styles.navigation}>
    {current && page!=='workout' && <a className={styles.back} href="#training">‹ Training</a>}
    <nav aria-label="Training destinations" className={styles.destinations}>
      {destinations.map(({label,route,icon:Icon})=>
        <a key={route} href={'#'+trainingHref(route)} aria-current={current?.route===route?'page':undefined}>
          <Icon size={17} aria-hidden="true"/><span>{label}</span>
        </a>)}
    </nav>
  </div>;
}
