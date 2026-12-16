/** Geometry uses actual wall-clock duration, not a minimum visual height.
 * Preview moves keep the original duration; resize changes only the end. */
export function calendarBlockGeometry(
 start:number,end:number,hourHeight:number,previewStart?:number,previewEnd?:number
){
 const px=hourHeight/60;
 return {top:(previewStart??start)*px,height:Math.max(0,(previewEnd??end)-start)*px};
}

/** Leave the centered first visible hour glyph below the sticky day header.
 * The header's normal height cancels its sticky height in the scroll offset. */
export function calendarInitialScroll(hourHeight:number,allDayHeight:number,labelHeight:number):number{
 return Math.max(0,6*hourHeight+allDayHeight-Math.ceil(labelHeight/2)-8);
}

/** Enlarge the hit area without changing the displayed duration. When two
 * targets would overlap, expose a single control opening the day's list. */
export function calendarTargets<T extends {top:number;height:number}>(blocks:T[],dayHeight:number) {
 const groups:{top:number;height:number;items:T[]}[]=[];
 for(const item of blocks){
  const height=Math.max(item.height,44);
  const top=Math.max(0,Math.min(item.top-(height-item.height)/2,dayHeight-height));
  const last=groups.at(-1);
  if(last&&top<last.top+last.height-0.01){
   last.height=Math.max(last.height,top+height-last.top);
   last.items.push(item);
  }else groups.push({top,height,items:[item]});
 }
 return groups;
}
