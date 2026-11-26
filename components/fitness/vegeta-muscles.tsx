'use client';
import React from 'react';
// Coordinates calibrated against the recovered 1353 × 1162 front/back illustration.
const regions:[string,number,number,number,number][]=[
 ['Chest',27,32,4,3.2],['Chest',35,32,4,3.2],['Shoulders',21.3,31,3,3.4],['Shoulders',40,31,3,3.4],
 ['Biceps',20.3,38,2.6,3.7],['Biceps',41.5,38,2.6,3.7],['Core',31,40.5,4,5.5],
 ['Quads',26,59.5,3.6,7.1],['Quads',36,59.5,3.6,7.1],['Back',64,37,3.8,6.2],['Back',73,37,3.8,6.2],
 ['Triceps',57.5,38,2.7,4],['Triceps',79,38,2.7,4],['Glutes',64.5,50,3.5,4.1],['Glutes',72,50,3.5,4.1],
 ['Hamstrings',62.7,61,3.1,7],['Hamstrings',74,61,3.1,7],['Calves',23.5,74,2.6,3.7],['Calves',38.6,74,2.6,3.7],['Calves',60.8,74,2.7,3.7],['Calves',75.6,74,2.7,3.7]
];
export function VegetaMuscles({counts}:{counts:Record<string,number>}){const total=Object.values(counts).reduce((s,n)=>s+n,0);return <figure className="v2-muscle-figure"><div><img src="/assets/vegeta-muscle-pair.png" alt="Full-body Vegeta front and back muscle visualization"/><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-label="Highlighted muscle groups from completed primary-muscle sets">{regions.map(([name,cx,cy,rx,ry],i)=>{const n=counts[name]||0;return n?<ellipse key={i} cx={cx} cy={cy} rx={rx} ry={ry} fill="#56e6c8" fillOpacity={.15+.6*n/Math.max(1,total)} stroke="#56e6c8" strokeWidth=".4"><title>{name}: {n} sets ({Math.round(n/total*100)}%)</title></ellipse>:null;})}</svg></div><figcaption>Front (left) · Back (right). Stylized workload map · primary-muscle sets, not a fatigue or medical measurement.</figcaption></figure>;}
