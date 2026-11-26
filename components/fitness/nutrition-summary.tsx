import React from 'react';
import {Nutrients,Targets} from '@/lib/fitness/model';

const macros = [
  {key:'protein',label:'Protein',color:'#53ebc9'},
  {key:'carbs',label:'Carbs',color:'#ff9987'},
  {key:'fat',label:'Fats',color:'#c498ff'},
] as const;

export function NutritionSummary({total,targets,days=1}:{total:Nutrients;targets:Targets;days?:number}){
  const ratios=macros.map(({key})=>total[key]/Math.max(1,targets[key]*days));
  return <div className="nutrition-composition"><div className="nutrition-orbits">
    <svg viewBox="0 0 112 112" aria-hidden="true">{macros.map(({key,color},i)=>{
      const radius=51-i*8;
      return <g key={key} fill="none" strokeWidth="6" transform="rotate(-90 56 56)">
        <circle cx="56" cy="56" r={radius} stroke="#ffffff16"/>
        {ratios[i]>0&&<circle cx="56" cy="56" r={radius} stroke={color} strokeLinecap="round" pathLength="100" strokeDasharray={Math.min(100,ratios[i]*100)+' 100'}/>}
      </g>;
    })}</svg><span><b>{Math.round(total.calories).toLocaleString()}</b><small>kcal</small></span></div>
    <div className="nutrition-bars">{macros.map(({key,label,color},i)=><div key={key}><strong>{label}<em style={{color}}>{Math.round(ratios[i]*100)}%</em></strong><small>{Math.round(total[key])}g / {targets[key]*days}g</small><i><u style={{background:color,width:Math.min(100,ratios[i]*100)+'%'}}/></i></div>)}</div></div>;
}

export function MicroTiles({total}:{total:Nutrients}){
  const tiles=[['Fiber',total.fiber,'g'],['Sodium',total.sodium,'mg'],['Iron',total.micronutrients?.iron,'mg'],['Potassium',total.micronutrients?.potassium,'mg']] as const;
  return <div className="nutrition-tiles">{tiles.map(([label,value,unit])=><span key={label}><b>{label}</b><small>{value==null?'Unlogged':Number(value.toFixed(1)).toLocaleString()+' '+unit}</small></span>)}</div>;
}
