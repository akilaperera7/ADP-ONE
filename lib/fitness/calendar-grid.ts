/** Geometry uses actual wall-clock duration, not a minimum visual height.
 * Preview moves keep the original duration; resize changes only the end. */
export function calendarBlockGeometry(
 start:number,end:number,hourHeight:number,previewStart?:number,previewEnd?:number
){
 const px=hourHeight/60;
 return {top:(previewStart??start)*px,height:Math.max(0,(previewEnd??end)-start)*px};
}
