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
