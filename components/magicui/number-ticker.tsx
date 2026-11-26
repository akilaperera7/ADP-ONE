"use client"

// Adapted from Magic UI Number Ticker (MIT; see LICENSE.md).
// Keep the final value available to assistive technology and respect reduced motion.
import {useEffect, useRef, type ComponentPropsWithoutRef} from "react"
import {useInView, useMotionValue, useReducedMotion, useSpring} from "motion/react"
import {cn} from "@/lib/utils"

interface NumberTickerProps extends ComponentPropsWithoutRef<"span"> {
 value: number
 startValue?: number
 delay?: number
 decimalPlaces?: number
}
export function NumberTicker({value, startValue=0, delay=0, decimalPlaces=0, className, ...props}:NumberTickerProps){
 const ref=useRef<HTMLSpanElement>(null)
 const reduced=useReducedMotion()
 const motionValue=useMotionValue(startValue)
 const springValue=useSpring(motionValue,{damping:28,stiffness:170})
 const isInView=useInView(ref,{once:true,margin:"0px"})
 const format=(number:number)=>Intl.NumberFormat("en-US",{minimumFractionDigits:decimalPlaces,maximumFractionDigits:decimalPlaces}).format(number)
 useEffect(()=>{
  if(reduced){
   springValue.jump(value)
   if(ref.current)ref.current.textContent=Intl.NumberFormat("en-US",{minimumFractionDigits:decimalPlaces,maximumFractionDigits:decimalPlaces}).format(value)
   return
  }
  const unsubscribe=springValue.on("change",latest=>{
   if(ref.current)ref.current.textContent=Intl.NumberFormat("en-US",{minimumFractionDigits:decimalPlaces,maximumFractionDigits:decimalPlaces}).format(Number(latest.toFixed(decimalPlaces)))
  })
  if(!isInView)return unsubscribe
  const timer=setTimeout(()=>motionValue.set(value),delay*1000)
  return ()=>{clearTimeout(timer);unsubscribe()}
 },[value,reduced,isInView,delay,decimalPlaces,motionValue,springValue])
 return <span className={cn("number-ticker",className)} {...props}>
  <span ref={ref} aria-hidden="true">{format(value)}</span>
  <span className="sr-only">{format(value)}</span>
 </span>
}
