'use client';

import React from 'react';

export function MuscleMap({counts,selected,onSelect}:{counts:Record<string,number>;selected:string;onSelect:(muscle:string)=>void}) {
  const max=Math.max(1,...Object.values(counts));
  const region=(muscle:string,path:string)=><path d={path} className="map-region" data-muscle={muscle}
    data-selected={selected===muscle||undefined} fill="var(--map-accent)" fillOpacity={counts[muscle] ? .22+.78*counts[muscle]/max : .05}
    stroke="var(--map-edge)" strokeWidth="1.8" strokeLinejoin="round" onClick={()=>onSelect(muscle)}>
    <title>{`${muscle}: ${counts[muscle]||0} completed sets`}</title>
  </path>;
  const pair=(muscle:string,path:string)=><g>
    {region(muscle,path)}
    <g transform="translate(120 0) scale(-1 1)">{region(muscle,path)}</g>
  </g>;
  const silhouette=<g fill="var(--map-body)">
    <ellipse cx="60" cy="23" rx="13" ry="16"/>
    <path d="M53 37 Q60 41 67 37 L69 45 C75 48 82 48 87 55 C94 65 96 78 99 91 L108 125 C111 133 113 140 110 145 Q106 150 102 144 L96 133 L84 96 L81 112 C80 124 85 135 84 148 L81 174 C82 188 78 206 78 221 L82 231 C85 237 80 240 74 240 L69 240 Q64 240 64 234 L63 216 L60 181 L57 216 L56 234 Q56 240 51 240 L46 240 C40 240 35 237 38 231 L42 221 C42 206 38 188 39 174 L36 148 C35 135 40 124 39 112 L36 96 L24 133 L18 144 Q14 150 10 145 C7 140 9 133 12 125 L21 91 C24 78 26 65 33 55 C38 48 45 48 51 45Z"/>
  </g>;
  const shoulders='M40 50 C34 50 29 58 27 68 L25 78 Q30 82 37 78 L40 67 Q42 57 45 52 Q43 50 40 50Z';
  const upperArms='M25 81 Q30 84 36 81 L33 96 Q31 105 27 110 Q21 113 18 107 L21 94Z';
  const calves='M42 179 Q48 182 54 179 C55 190 51 200 51 208 L50 220 Q47 222 44 220 L44 207 C42 197 40 188 42 179Z';

  return <div className="muscle-map"><svg viewBox="0 0 260 270" role="img" aria-label="Front and back schematic of primary muscle training volume">
    <g transform="translate(0 0)">
      {silhouette}
      {pair('Shoulders',shoulders)}
      {pair('Chest','M47 50 C42 51 39 57 39 63 L40 71 C44 77 51 79 58 76 L58 55 Q54 49 47 50Z')}
      {region('Core','M41 81 Q49 83 58 80 L62 80 Q71 83 79 81 L76 101 Q73 112 71 119 Q60 125 49 119 Q47 112 44 101Z')}
      {pair('Biceps',upperArms)}
      {pair('Quads','M42 123 Q49 127 58 124 L58 146 Q57 161 54 174 Q48 179 42 172 C40 157 38 139 42 123Z')}
      {pair('Calves',calves)}
      <text x="60" y="263" textAnchor="middle">Front</text>
    </g>
    <g transform="translate(140 0)">
      {silhouette}
      {pair('Shoulders',shoulders)}
      {region('Back','M48 50 Q60 56 72 50 C78 51 81 61 80 72 Q77 89 71 101 L68 113 Q60 118 52 113 L49 101 Q43 89 40 72 C39 61 42 51 48 50Z')}
      {pair('Triceps',upperArms)}
      {pair('Glutes','M45 113 Q51 116 59 118 L59 135 Q54 142 45 140 Q39 138 39 132 Q39 121 45 113Z')}
      {pair('Hamstrings','M40 143 Q49 147 58 142 L58 150 Q56 163 54 174 Q48 179 42 172 Q39 155 40 143Z')}
      {pair('Calves',calves)}
      <text x="60" y="263" textAnchor="middle">Back</text>
    </g>
  </svg></div>;
}
