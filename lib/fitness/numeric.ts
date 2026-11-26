// Keep text in the UI; parse only at the numeric boundary. No step rounding.
export type NumericRules = {min?:number; max?:number; integer?:boolean; optional?:boolean};
export function parseNumeric(text:string, rules:NumericRules={}) {
  const normalized=text.trim().replace(',', '.');
  if (!normalized) return {value:null,error:rules.optional?'':'Enter a value.'};
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized))
    return {value:null,error:'Use a number with one decimal point or comma.'};
  const value=Number(normalized);
  if (!Number.isFinite(value)) return {value:null,error:'Enter a finite number.'};
  if (rules.integer&&!Number.isInteger(value)) return {value:null,error:'Enter a whole number.'};
  if (value<(rules.min??0)||value>(rules.max??Number.MAX_VALUE))
    return {value:null,error:`Enter a value from ${rules.min??0} to ${rules.max??Number.MAX_VALUE}.`};
  return {value,error:''};
}
