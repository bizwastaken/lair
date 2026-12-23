// The time of day and the weather over a battlemap. Players see both.
export const lights={
  day:['Daylight',''],golden:['Golden hour','#f2b56b'],dusk:['Dusk','#a17fae'],night:['Night','#40558f'],cave:['Underground','#6b6257'],blood:['Blood moon','#b04a3e'],
} as const;
export type Light=keyof typeof lights;
export const weathers={none:'Clear',rain:'Rain',snow:'Snow',mist:'Drifting mist',embers:'Embers'} as const;
export type Weather=keyof typeof weathers;

/** One square of weather that repeats without a seam, the same every time. */
export function weatherTile(kind:Exclude<Weather,'none'>){
  let seed=7;
  const next=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const side={rain:260,snow:300,mist:900,embers:360}[kind],count={rain:22,snow:20,mist:7,embers:12}[kind];
  let marks='';
  for(let i=0;i<count;i++){
    const room=kind==='mist'?230:kind==='rain'?34:8;
    const x=(room+next()*(side-2*room)).toFixed(1),y=(room+next()*(side-2*room)).toFixed(1),r=next();
    marks+=kind==='rain'?`<path d="M${x} ${y}v${(14+r*18).toFixed(1)}" stroke="#dbe6ee" stroke-opacity="${(.35+r*.4).toFixed(2)}" stroke-width="1.4" stroke-linecap="round"/>`
      :kind==='snow'?`<circle cx="${x}" cy="${y}" r="${(1.2+r*2.4).toFixed(1)}" fill="#fff" fill-opacity="${(.5+r*.45).toFixed(2)}"/>`
      :kind==='embers'?`<circle cx="${x}" cy="${y}" r="${(1+r*2).toFixed(1)}" fill="${r>.5?'#ffb347':'#ff7a33'}" fill-opacity="${(.5+r*.5).toFixed(2)}"/>`
      :`<circle cx="${x}" cy="${y}" r="${(130+r*95).toFixed(1)}" fill="url(#m)"/>`;
  }
  const defs=kind==='mist'?'<defs><radialGradient id="m"><stop offset="0" stop-color="#e6e8e6" stop-opacity=".5"/><stop offset="1" stop-color="#e6e8e6" stop-opacity="0"/></radialGradient></defs>':'';
  return {side,url:'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}" fill="none">${defs}${marks}</svg>`)};
}
