// The time of day and the weather over a battlemap. Players see both.
export const lights={
  day:['Daylight',''],golden:['Golden hour','#f2b56b'],dusk:['Dusk','#a17fae'],night:['Night','#40558f'],cave:['Underground','#6b6257'],blood:['Blood moon','#b04a3e'],
} as const;
export type Light=keyof typeof lights;
export const weathers={none:'Clear',rain:'Rain',storm:'Storm',snow:'Snow',blizzard:'Blizzard',leaves:'Autumn leaves',wind:'Harsh wind',mist:'Drifting mist',embers:'Embers'} as const;
export const weatherIcons:Record<Weather,string>={none:'sun',rain:'cloud-rain',storm:'cloud-lightning',snow:'snowflake',blizzard:'cloud-snow',leaves:'leaf',wind:'wind',mist:'waves',embers:'flame'};
export type Weather=keyof typeof weathers;
