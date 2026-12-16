import {formatNumber,type MealEntry} from '@/lib/fitness/model';
import styles from './training-dashboard.module.css';

export const macros=[
  {key:'protein',label:'Protein',radius:47},
  {key:'carbs',label:'Carbs',radius:38},
  {key:'fat',label:'Fat',radius:29},
] as const;

type MacroKey=typeof macros[number]['key'];
type MacroProgress={key:MacroKey;radius:number;progress:number};

export function loggedNutrient(entries:MealEntry[],key:'calories'|MacroKey,total:number) {
  if(!entries.length)return '—';
  if(!entries.every(entry=>Number.isFinite(entry[key])))return 'Unknown';
  return total>0&&total<0.1?'<0.1':formatNumber(total,1);
}

export function NutritionWheel({calories,values,training=false}:{calories:string;values:MacroProgress[];training?:boolean}) {
  return <div className={styles.wheel} data-testid={training?'training-nutrition-wheel':'nutrition-wheel'}>
    <svg viewBox="0 0 106 106" aria-hidden="true">
      {values.map(({key,radius,progress})=><g key={key} className={styles[key]}>
        <circle cx="53" cy="53" r={radius} className={styles.track}/>
        {progress>0&&<circle cx="53" cy="53" r={radius} pathLength="100" strokeDasharray={progress+' 100'}
          transform="rotate(-90 53 53)" className={styles.arc} data-macro={key}/>}
      </g>)}
    </svg>
    <div className={styles.energyValue} data-testid={training?'training-calories':undefined}>
      <strong>{calories}</strong>{calories!=='—'&&calories!=='Unknown'&&<small>kcal</small>}
    </div>
  </div>;
}
