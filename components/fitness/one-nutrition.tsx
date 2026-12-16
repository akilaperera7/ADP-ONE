'use client';

import React,{useLayoutEffect,useRef,useState} from 'react';
import styles from './nutrition-mobile.module.css';
import relay from './nutrition-relay.module.css';
import {recipeDraftError} from '@/lib/fitness/nutrition-draft';
import {matchesNutritionSearch} from '@/lib/fitness/nutrition-draft';
import {nutritionPeriod,summarizeNutritionPeriod,recordedNutrient,MAX_CUSTOM_NUTRITION_DAYS} from '@/lib/fitness/nutrition-period';
import {AlertDialog,AlertDialogAction,AlertDialogCancel,AlertDialogContent,AlertDialogDescription,AlertDialogFooter,AlertDialogHeader,AlertDialogTitle} from '@/components/ui/alert-dialog';
import {Activity,Apple,BookOpen,ChevronDown,ChevronLeft,ChevronRight,Coffee,Flame,Moon,Pencil,Plus,Search,ShieldCheck,Sun,Sunrise,Sunset,Trash2,UtensilsCrossed} from 'lucide-react';
import {NutritionSummary,MicroTiles} from './nutrition-summary';
import {useFitness} from './store';
import Hydration from './hydration';
import {FoodEditor,LogFoodDialog,RecipeEditor} from './nutrition';
import {Food,MealEntry,MealType,Recipe,dayKey,formatNumber,recipeConfidence,recipeNutrients,scaleNutrients,shiftDay,sumNutrients,uid,zeroNutrients,MICRONUTRIENTS} from '@/lib/fitness/model';

import {loggedNutrient,macros,NutritionWheel} from './nutrition-wheel';

const meals:MealType[]=['Breakfast','Lunch','Dinner','Snacks'];
const mealIcons=[Coffee,Sun,Sunset,Moon];
const fitnessMealIcons=[Sunrise,UtensilsCrossed,Moon,Apple];
const percent=(value:number,target:number)=>target>0?Math.max(0,Math.min(100,value/target*100)):0;
const formatDate=(date:string)=>new Date(`${date}T12:00:00Z`).toLocaleDateString('en-GB',{weekday:'long',month:'short',day:'numeric',timeZone:'UTC'});

export default function OneNutrition({trainingOrigin=false,openLog=false,openNutrients=false,openDiary=false,onCloseDiaryRoute}:{trainingOrigin?:boolean;openLog?:boolean;openNutrients?:boolean;openDiary?:boolean;onCloseDiaryRoute?:()=>void}){
 const {data,remove,busy,demo}=useFitness();
 const today=dayKey(new Date(),data.targets.timezone);
 const [periodMode,setPeriodMode]=useState<number|'custom'>(1);
 const [customStart,setCustomStart]=useState(()=>shiftDay(today,-6));
 const [date,setDate]=useState(today);
 const [tab,setTab]=useState<'diary'|'foods'|'recipes'>('diary');
 const [showLibrary,setShowLibrary]=useState(openDiary);
 const [showMicros,setShowMicros]=useState(false);
 const [showDate,setShowDate]=useState(false);
 const [landing,setLanding]=useState<{tab:'diary'|'foods'|'recipes'|'dashboard'}|null>(null);
 const [selectedMeal,setSelectedMeal]=useState<MealType|undefined>();
 const diaryHeading=useRef<HTMLHeadingElement>(null);
 const nutrients=useRef<HTMLDetailsElement>(null);
 useLayoutEffect(()=>{
   if(!openNutrients||!nutrients.current)return;
   const detail=nutrients.current;
   detail.open=true;
   detail.querySelector('summary')?.focus({preventScroll:true});
   const frame=requestAnimationFrame(()=>detail.scrollIntoView({block:'start',behavior:'instant'}));
   return()=>cancelAnimationFrame(frame);
 },[openNutrients]);
 const origin=useRef<HTMLElement|null>(null);
 const openDetail=(t:'diary'|'foods'|'recipes',meal:MealType|undefined,trigger:HTMLElement)=>{origin.current=trigger;setSelectedMeal(t==='diary'?meal:undefined);setTab(t);setShowLibrary(true);setLanding({tab:t});};
 const closeDiary=()=>{if(openDiary&&onCloseDiaryRoute){onCloseDiaryRoute();return;}setSelectedMeal(undefined);setShowLibrary(false);setShowMicros(false);setLanding({tab:'dashboard'});};
 const selectTab=(t:'diary'|'foods'|'recipes')=>{setSelectedMeal(undefined);setShowMicros(false);setTab(t);if(t==='diary')setLanding({tab:t});};
 useLayoutEffect(()=>{
   if(!landing)return;
   const mobile=window.matchMedia('(max-width:767px)').matches;
   if(landing.tab==='dashboard'){origin.current?.focus({preventScroll:true});origin.current?.scrollIntoView({block:'center',behavior:'instant'});}
   else if(landing.tab==='diary'){
     const heading=diaryHeading.current;
     if(!heading)return;
     // The diary heading and daily totals are the landing target, not a lower meal card.
     heading.focus({preventScroll:true});
     if(mobile)window.scrollTo({top:0,behavior:'instant'});else heading.scrollIntoView({block:'start',behavior:'instant'});
   }else if(mobile)window.scrollTo({top:0,behavior:'instant'});else document.getElementById('fm-food-library')?.scrollIntoView({block:'start',behavior:'instant'});
   setLanding(null);
 },[landing]);
 const [log,setLog]=useState<{meal:MealType;entry?:MealEntry}|null>(openLog?{meal:'Lunch'}:null);
 const [food,setFood]=useState<Food|null>(null);
 const [recipe,setRecipe]=useState<Recipe|null>(null);
 const [deletion,setDeletion]=useState<MealEntry|null>(null);
 const [query,setQuery]=useState('');
 const [recipeQuery,setRecipeQuery]=useState('');
 const matchingRecipes=data.recipes.filter(r=>matchesNutritionSearch([r.name,r.notes],recipeQuery));
 const entries=data.entries.filter(e=>e.date===date);
 const total=sumNutrients(entries);
 const period=nutritionPeriod(date,periodMode,customStart);
 const {entries:periodEntries,total:periodTotal,loggedDays,hasUnknownFiber}=summarizeNutritionPeriod(data.entries,period);
 const days=period.days;
 const target=data.targets.calories;
 const remaining=target-total.calories;
 const newFood=()=>setFood({id:uid(),name:'',brand:'',unit:'g',servingSize:100,...zeroNutrients(),sugar:null,sodium:null,source:'Manually entered',confidence:'User defined'});
 const newRecipe=()=>setRecipe({id:uid(),name:'',portions:4,ingredients:[],notes:''});
 const logRecipe=(r:Recipe)=>{
   const nutrition=recipeNutrients(r,data.foods);
   setLog({meal:'Lunch',entry:{id:'',date,meal:'Lunch',foodId:null,recipeId:r.id,name:r.name,brand:'Recipe',quantity:1,unit:'portion',source:'Calculated from recipe ingredients',confidence:recipeConfidence(r,data.foods),...scaleNutrients(nutrition,1/Math.max(.1,r.portions))}});
 };
 const macroRows=[
  {label:'Protein',value:total.protein,target:data.targets.protein,color:'#68eacb',tone:'mint'},
  {label:'Carbs',value:total.carbs,target:data.targets.carbs,color:'#74c7f8',tone:'cyan'},
  {label:'Fat',value:total.fat,target:data.targets.fat,color:'#bb9aff',tone:'purple'},
  {label:'Fiber',value:total.fiber,target:data.targets.fiber,color:'#ffb572',tone:'orange'},
 ];
 const rangeControls=<>
  <div className="v2-segments" aria-label="Nutrition reporting period">{([1,7,30,'custom'] as const).map(d=><button key={d} aria-pressed={d===periodMode} onClick={()=>{if(d==='custom')setCustomStart(shiftDay(date,-6));setPeriodMode(d);}}>{d===1?'Today':d==='custom'?'Custom':d+' days'}</button>)}</div>
  {periodMode==='custom'&&<section className="one-panel nutrition-custom-period"><label>From<input type="date" aria-label="Nutrition period start" min={shiftDay(date,1-MAX_CUSTOM_NUTRITION_DAYS)} max={date} value={period.start} onChange={e=>{if(e.target.value)setCustomStart(e.target.value);}}/></label><label>To<input type="date" aria-label="Nutrition period end" max={today} value={date} onChange={e=>{if(e.target.value&&e.target.value<=today)setDate(e.target.value);}}/></label></section>}
 </>;
 return <section className={`one-food-page ${showLibrary&&tab==='diary'?relay.diaryMode:''} ${trainingOrigin?relay.fitnessNutrition:''}`} aria-label="Nutrition diary" data-diary-view={showLibrary&&tab==='diary'?'true':undefined} data-library-view={showLibrary&&tab!=='diary'?'true':undefined} data-micros-view={showMicros?'true':undefined}>
  <header className="fm-home fm-title fm-nutrition-title"><h1>Nutrition</h1>{!trainingOrigin&&<p>Energy, macros and micronutrients</p>}</header><header className="one-page-head one-food-head fm-nutrition-desktop">
   <div><p className="one-kicker">DAILY INTAKE</p><h1>Nutrition</h1></div>
   <button className="one-food-log-button" onClick={()=>setLog({meal:'Lunch'})}><Plus size={18}/> Log food</button>
  </header>

  <button className="fm-mobile-only fm-text-link" onClick={()=>setShowDate(v=>!v)} aria-expanded={showDate}>{date===today?(trainingOrigin?'Today · '+formatDate(date):'Today'):formatDate(date)} · Change date ›</button><div className={`one-food-date-bar ${showDate?'fm-date-open':''}`} aria-label="Nutrition date selector">
   <button className="one-food-date-arrow" onClick={()=>setDate(shiftDay(date,-1))} aria-label="Previous day"><ChevronLeft size={18}/></button>
   <label className="one-food-date-label"><span>{date===today?'Today':formatDate(date)} <ChevronDown size={13}/></span><input type="date" aria-label="Choose nutrition date" value={date} max={today} onChange={e=>e.target.value&&setDate(e.target.value)}/></label>
   <button className="one-food-date-arrow" onClick={()=>setDate(shiftDay(date,1))} disabled={date>=today} aria-label="Next day"><ChevronRight size={18}/></button>
  </div>

  {!trainingOrigin&&rangeControls}

  {demo&&<p className="one-food-coverage-note">DEMO · illustrative records, not account data</p>}
 {(!trainingOrigin||(days>1&&loggedDays>0&&loggedDays<days))&&<p className="one-food-coverage-note">{loggedDays} of {days} {days===1?'day':'days'} with logged food. Targets cover the full selected period.</p>}
  <div className="fm-home fm-nutrition-dashboard" data-figma-node="133:4234">
   <section className={`fm-card nutrition-fidelity-summary ${styles.energyCard} ${trainingOrigin?relay.fitnessEnergy:''}`} aria-label="Energy and macros" data-figma-node="133:4267">
    <header className={styles.panelHeading}><h2>Energy &amp; macros</h2>
      <button className={styles.textLink} onClick={e=>openDetail('diary',undefined,e.currentTarget)}>Diary <ChevronRight size={14}/></button>
    </header>
    {trainingOrigin?<div className={relay.wheelSummary}>
      <div className={relay.wheelCenter}>
        <NutritionWheel calories={loggedNutrient(periodEntries,'calories',periodTotal.calories)}
          values={macros.map(macro=>({...macro,progress:!demo&&periodEntries.length&&periodEntries.every(entry=>Number.isFinite(entry[macro.key]))
            ?percent(periodTotal[macro.key],data.targets[macro.key]*days):0}))}/>
        {!demo&&Number.isFinite(target)&&target>0&&<small>of {formatNumber(target*days)} kcal</small>}
      </div>
      <dl className={relay.wheelMacros}>{macros.map(({key,label})=>{
        const amount=loggedNutrient(periodEntries,key,periodTotal[key]);
        const goal=data.targets[key]*days;
        return <div key={key} data-macro={key}><dt>{label}</dt><dd>{amount}{amount!=='—'&&amount!=='Unknown'?' g':''}
          {!demo&&Number.isFinite(goal)&&goal>0&&<small> / {formatNumber(goal)} g goal</small>}</dd></div>;
      })}</dl>
    </div>:<>    <div className={styles.energyValue}>
      <strong>{loggedDays ? formatNumber(periodTotal.calories,1) : '—'} kcal</strong>
      {Number.isFinite(target)&&target>0 && <small>of {formatNumber(target*days)} kcal</small>}
    </div>
    {loggedDays>0 && target>0 && <span className={styles.energyBar} aria-hidden="true"><i style={{width:percent(periodTotal.calories,target*days)+'%'}}/></span>}
    <dl className={styles.macroGrid}>{(['protein','carbs','fat'] as const).map((key,i)=>{
      const goal=data.targets[key]*days;
      return <div key={key}>
        <dt>{['Protein','Carbs','Fat'][i]}</dt>
        <dd>{loggedDays ? formatNumber(periodTotal[key],1) : '—'} g</dd>
        {loggedDays>0 && goal>0 && <span className={styles.macroBar} aria-hidden="true"><i style={{width:percent(periodTotal[key],goal)+'%'}}/></span>}
      </div>;
    })}</dl>
    </>}
   </section>
   <div className={styles.actions}>
     <button onClick={()=>setLog({meal:'Lunch'})}><Plus size={16} aria-hidden="true"/>Log food</button>
     <button onClick={e=>openDetail('foods',undefined,e.currentTarget)}>Saved foods &amp; recipes</button>
   </div>
   <section className={`fm-card ${styles.mealCard}`}>
     <header className={styles.panelHeading}><h2>Food diary</h2>
       <button className={styles.textLink} aria-label={`Open food diary for ${formatDate(date)}`} onClick={e=>openDetail('diary',undefined,e.currentTarget)}>{date===today?'Today':formatDate(date)} <ChevronRight size={14}/></button>
     </header>
     <div className={`${styles.mealGrid} ${trainingOrigin?relay.fitnessMeals:''}`}>{meals.map((meal,i)=>{
       const MealIcon=fitnessMealIcons[i];
       const items=entries.filter(entry=>entry.meal===meal);
       return <div key={meal}>
         <button className={styles.mealLabel} onClick={e=>openDetail('diary',meal,e.currentTarget)}>
           {trainingOrigin&&<MealIcon size={15} aria-hidden="true"/>}<b>{meal}</b><small>{items.length?formatNumber(sumNutrients(items).calories)+' kcal':'No entries'}</small>
         </button>
         <button className={styles.addMeal} aria-label={`Add food to ${meal}`} onClick={()=>setLog({meal})}><Plus size={13} aria-hidden="true"/>{trainingOrigin&&<span>Add</span>}</button>
       </div>;
     })}</div>
   </section>
  </div><div className="fm-nutrition-desktop">  <section className="one-panel goal-strip"><b>{days===1?'Daily':'Period'} goal · {(target*days).toLocaleString()} kcal</b><span>{Math.round(periodTotal.calories/(target*days)*100)}%</span></section>
  <section className="one-panel"><h2>Macros &amp; Energy Summary</h2><NutritionSummary total={periodTotal} targets={data.targets} days={days}/></section>
  <section className="one-panel micro-detail"><h2>Micronutrient Grid</h2><MicroTiles total={periodTotal}/></section>
  <section className="one-panel"><h2>Insights</h2><p>{Math.round(Math.abs(target*days-periodTotal.calories)).toLocaleString()} kcal {periodTotal.calories>target*days?'above':'below'} your goal for the selected period.</p></section>
  {hasUnknownFiber&&<p className="one-food-coverage-note">Fiber totals include recorded values only; some entries are missing fiber data.</p>}

</div>
  <div className={`${styles.summaryPair} ${relay.dashboardPair}`}>
   <Hydration date={date} quick={trainingOrigin}/>
   <div className="fm-home fm-nutrition-dashboard">
   <section className="fm-card"><div className="fm-card-heading"><h2 className={relay.micronutrientTitle}>Micronutrients</h2><button className="fm-text-link" onClick={e=>{if(!window.matchMedia('(max-width:767px)').matches){const details=document.querySelector<HTMLDetailsElement>('.one-food-details');if(details){details.open=true;details.scrollIntoView({block:'start'});}return;}origin.current=e.currentTarget;setShowLibrary(false);setShowMicros(true);window.scrollTo({top:0,behavior:'instant'});}}>Expand ›</button></div><div className={styles.micros}>{(['fiber','sodium','potassium','iron'] as const).map((key,i)=>{const n=key==='fiber'?{value:periodEntries.some(e=>!e.fiberUnknown)?periodTotal.fiber:null,partial:hasUnknownFiber}:recordedNutrient(periodEntries,key);return <span key={key}><small>{['Fiber','Sodium','Potassium','Iron'][i]}</small><b>{n.value===null?'Not recorded':`${formatNumber(n.value,1)} ${key==='fiber'?'g':'mg'}${n.partial?'*':''}`}</b></span>;})}</div></section>
   </div>
  </div>
  {trainingOrigin&&<details className={relay.nutritionRanges}>
   <summary>{periodMode===1?'Nutrition trends':periodMode==='custom'?'Custom period':periodMode+' days'}</summary>{rangeControls}
  </details>}
  <div id="fm-food-library" className={showLibrary?'fm-library-open':'fm-library-closed'}>{showLibrary&&tab!=='diary'&&<header className="nutrition-detail-header" data-figma-node="7:1195"><div className="detail-brand"><a href="#home"><img src="/assets/brand/l-prism-dark.svg" alt=""/>ADP One</a><button onClick={closeDiary}>‹ Nutrition</button></div><div className="detail-title"><h1>Food library</h1>{!trainingOrigin&&<p>Your reusable meals and ingredients</p>}</div></header>}  <div className="one-food-navigation" role="tablist" aria-label="Nutrition sections">
   <button role="tab" aria-selected={tab==='diary'} className={tab==='diary'?'is-current':''} onClick={()=>selectTab('diary')}><UtensilsCrossed size={15}/>Diary</button>
   <button role="tab" aria-selected={tab==='foods'} className={tab==='foods'?'is-current':''} onClick={()=>selectTab('foods')}><Apple size={15}/>Foods <small>{data.foods.length}</small></button>
   <button role="tab" aria-selected={tab==='recipes'} className={tab==='recipes'?'is-current':''} onClick={()=>selectTab('recipes')}><BookOpen size={15}/>Recipes</button>
  </div>

  {tab==='diary'&&<div role="tabpanel" className={relay.diary} data-figma-node="72:2998">
   <button type="button" className={relay.diaryBack} onClick={closeDiary}><ChevronLeft size={16}/> Nutrition</button><div className={`one-food-section-heading one-food-list-title ${relay.diaryHeading}`}><div><h2 ref={diaryHeading} tabIndex={-1}>Food diary</h2><p>{date===today?'Today':formatDate(date)} · {entries.length} {entries.length===1?'entry':'entries'}</p></div>
   {trainingOrigin&&showLibrary&&<div className={relay.diaryDates} aria-label="Diary date">
    <button type="button" onClick={()=>setDate(shiftDay(date,-1))} aria-label="Previous diary day"><ChevronLeft size={17}/></button>
    <button type="button" onClick={()=>setDate(shiftDay(date,1))} disabled={date>=today} aria-label="Next diary day"><ChevronRight size={17}/></button>
   </div>}</div>
   <section className={relay.diaryTotal} aria-label="Daily diary totals">{trainingOrigin&&!entries.length?<p>No food logged for this date.</p>:<><strong>{formatNumber(total.calories)} kcal</strong><p>Protein {formatNumber(total.protein,1)} g · Carbs {formatNumber(total.carbs,1)} g · Fat {formatNumber(total.fat,1)} g</p></>}</section><div className="one-food-meal-list">{meals.map((meal,i)=>{
    const items=entries.filter(e=>e.meal===meal),nutrients=sumNutrients(items),Icon=(trainingOrigin?fitnessMealIcons:mealIcons)[i];
    return <section className="one-food-meal-card" id={`fm-meal-${meal}`} data-selected-meal={selectedMeal===meal?'true':undefined} key={meal}>
     <div className="one-food-meal-top"><div className={`one-food-meal-icon meal-icon-${i}`}><Icon size={20} aria-hidden="true"/></div><div className="one-food-meal-name"><h3>{meal}<span className="nutrition-fidelity-meal-total">{items.length?` · ${formatNumber(nutrients.calories)} kcal`:null}</span></h3><small>{items.length} {items.length===1?'item':'items'}</small></div><div className="one-food-meal-calories"><strong>{formatNumber(nutrients.calories)}</strong><small>kcal</small></div><button className="one-food-meal-add" onClick={()=>setLog({meal})} aria-label={`Add food to ${meal}`}><Plus size={19}/></button></div>
     {items.length?<div className="one-food-meal-entries">{items.map(e=><div className="one-food-entry" key={e.id}>
      <button className="one-food-entry-info" onClick={()=>setLog({meal,entry:e})} aria-label={`Edit ${e.name}`}><strong>{e.name}</strong><small>{e.brand?`${e.brand} · `:''}{e.quantityDescription||`${formatNumber(e.quantity,1)} ${e.unit}${e.unit==='portion'&&e.quantity!==1?'s':''}`}</small></button>
      <span className="one-food-entry-kcal">{formatNumber(e.calories)} <small>kcal</small></span>
      <button className="one-food-entry-delete" aria-label={`Delete ${e.name}`} onClick={()=>setDeletion(e)}><Trash2 size={15}/></button>
     </div>)}</div>:<button className="one-food-meal-empty" onClick={()=>setLog({meal})}>Nothing logged yet <span>Add food <Plus size={13}/></span></button>}
     {!!items.length&&<div className="one-food-meal-macros"><span>P <b>{formatNumber(nutrients.protein,1)}g</b></span><span>C <b>{formatNumber(nutrients.carbs,1)}g</b></span><span>F <b>{formatNumber(nutrients.fat,1)}g</b></span></div>}
    </section>;
   })}</div>
   <button className="one-food-wide-add" onClick={()=>setLog({meal:selectedMeal??'Lunch'})}><Plus size={18}/>Log another food</button>
  </div>}

  {tab==='foods'&&<div role="tabpanel" className="one-food-library">
   <div className="one-food-section-heading one-food-list-title"><h2>Saved foods</h2><button onClick={newFood}><Plus size={16}/> New food</button></div>
   <label className="one-food-search"><Search size={17}/><input aria-label="Search saved foods" placeholder="Find a food or brand" value={query} onChange={e=>setQuery(e.target.value)}/></label>
   <p className="one-food-library-hint">Nutrition values are recorded per 100 g or 100 ml.</p>
   <div className="one-food-library-list">{data.foods.filter(f=>matchesNutritionSearch([f.name,f.brand],query)).map(f=><button key={f.id} className="one-food-library-row" onClick={()=>setFood({...f})}><span className="one-food-library-symbol"><Apple size={18}/></span><span className="one-food-library-info"><strong>{f.name}</strong><small>{f.brand||'Saved food'} · per 100 {f.unit}</small></span><span className="one-food-library-kcal">{formatNumber(f.calories)} <small>kcal</small></span><Pencil size={16}/></button>)}</div>
   {!data.foods.length&&<div className="one-food-empty-panel"><Apple size={27}/><h3>Start your food library</h3><p>Save a product from its nutrition label, then log portions in seconds.</p><button onClick={newFood}><Plus size={15}/>Add your first food</button></div>}
   {data.foods.length>0&&!data.foods.some(f=>matchesNutritionSearch([f.name,f.brand],query))&&<p className="one-food-no-results">No foods match “{query}”.</p>}
  </div>}

  {tab==='recipes'&&<div role="tabpanel" className="one-food-library">
   <div className="one-food-section-heading one-food-list-title"><h2>Your recipes</h2><button onClick={newRecipe}><Plus size={16}/> New recipe</button></div>
   <label className="one-food-search"><Search size={17}/><input aria-label="Search recipes" placeholder="Find a recipe" value={recipeQuery} onChange={e=>setRecipeQuery(e.target.value)}/></label>
   {data.recipes.length>0&&!matchingRecipes.length&&<p className="one-food-no-results">No recipes match “{recipeQuery}”.</p>}
   <div className="one-food-recipe-list">{matchingRecipes.map(r=>{const nutrition=recipeNutrients(r,data.foods),portion=Math.max(.1,r.portions);return <article className="one-food-recipe-card" key={r.id}>
    <div className="one-food-recipe-head"><span className="one-food-library-symbol"><BookOpen size={20}/></span><div><h3>{r.name}</h3><small>{r.ingredients.length} ingredients · {r.portions} portions</small></div><button aria-label={`Edit ${r.name}`} onClick={()=>setRecipe(structuredClone(r))}><Pencil size={17}/></button></div>
    <div className="one-food-recipe-nutrients"><strong>{formatNumber(nutrition.calories/portion)} <small>kcal / portion</small></strong><span>P {formatNumber(nutrition.protein/portion,1)}g · C {formatNumber(nutrition.carbs/portion,1)}g · F {formatNumber(nutrition.fat/portion,1)}g</span></div>
    {r.notes&&<p className="one-food-recipe-notes">{r.notes}</p>}
    {recipeDraftError(r,data.foods)&&<p role="status">Recipe needs attention before logging.</p>}<button className="one-food-recipe-log" disabled={!!recipeDraftError(r,data.foods)} onClick={()=>logRecipe(r)}><Plus size={16}/> Log a portion</button>
   </article>;})}</div>
   {!data.recipes.length&&<div className="one-food-empty-panel"><BookOpen size={27}/><h3>Cook once. Log easily.</h3><p>Build recipes from saved foods and track your portions precisely.</p><button onClick={newRecipe}><Plus size={15}/>Create a recipe</button></div>}
  </div>}

  </div>{showMicros&&<section className="adp-detail-surface nutrition-micros-screen" data-figma-node="16:1656"><header className="detail-brand"><a href="#home"><img src="/assets/brand/l-prism-dark.svg" alt=""/>ADP One</a><button onClick={closeDiary}>‹ Nutrition</button></header><header className="detail-title"><h1>Micronutrients</h1><p>{days===1?formatDate(date):`${days}-day nutrient overview`}</p></header>{demo&&<small className="detail-context">DEMO · sample workspace</small>}<section className="detail-glass"><h2>Recorded intake</h2><div className="detail-list-row"><strong>Fiber</strong><b>{periodEntries.some(e=>!e.fiberUnknown)?`${formatNumber(periodTotal.fiber,1)} g${hasUnknownFiber?"*":""}`:"Not recorded"} / {formatNumber(data.targets.fiber*days,1)} g</b></div>{[{key:"sodium",label:"Sodium",unit:"mg"},{key:"sugar",label:"Sugar",unit:"g"},...MICRONUTRIENTS].map(n=>{const {value,partial}=recordedNutrient(periodEntries,n.key);return <div className="detail-list-row" key={n.key}><strong>{n.label}</strong><b>{value===null?"Not recorded":`${formatNumber(value,1)} ${n.unit}${partial?"*":""}`}</b></div>;})}</section><section className="detail-glass"><h2>Track your daily targets</h2><p>Values are derived from recorded foods and meal logs. An asterisk means partial data. Unknown nutrients are never treated as zero.</p></section><button className="detail-action" onClick={()=>setLog({meal:"Lunch"})}>+ Log food</button></section>}<details ref={nutrients} className="one-food-details"><summary><span><Activity size={18}/> Vitamins & nutrients</span><span>View breakdown <ChevronDown size={15}/></span></summary>
   <p>Totals for the selected {days===1?'day':`${days}-day period`}. Only recorded values are included. Missing nutrients are not assumed to be zero.</p>
   <div className="one-food-nutrient-list">{[{key:'sugar',label:'Sugar',unit:'g'},{key:'sodium',label:'Sodium',unit:'mg'},...MICRONUTRIENTS].map(n=>{const {value,partial}=recordedNutrient(periodEntries,n.key);return <div key={n.key}><span>{n.label}</span><strong>{value!==null?`${formatNumber(value,1)} ${n.unit}`:'Not recorded'}{partial&&<small>partial</small>}</strong></div>;})}</div>
  </details>
  <p className="one-food-trust"><ShieldCheck size={15}/> Sources and confidence are preserved for every logged food.</p>

  <FoodEditor food={food} onClose={()=>setFood(null)}/>
  <RecipeEditor recipe={recipe} onClose={()=>setRecipe(null)}/>
  <LogFoodDialog compactPortion={trainingOrigin} log={log} date={date} onClose={()=>setLog(null)} onRemove={setDeletion}/>
  <AlertDialog open={!!deletion} onOpenChange={v=>!v&&!busy&&setDeletion(null)}><AlertDialogContent className={relay.removeAlert} data-figma-node="94:3427"><AlertDialogHeader><AlertDialogTitle>Remove food entry?</AlertDialogTitle><AlertDialogDescription>{deletion?.name} · {deletion?.meal} · {formatNumber(deletion?.calories??0)} kcal</AlertDialogDescription></AlertDialogHeader><p>Only this diary entry is removed. Your saved food or recipe is unchanged.</p><AlertDialogFooter><AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel><AlertDialogAction disabled={busy} onClick={async e=>{e.preventDefault();if(deletion&&await remove('entries',deletion.id))setDeletion(null);}}>Remove</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
 </section>;
}

