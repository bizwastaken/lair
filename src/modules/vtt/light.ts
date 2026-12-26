// The time of day and the weather over a battlemap. Players see both.
export const lights={
  day:['Daylight',''],golden:['Golden hour','#f2b56b'],dusk:['Dusk','#a17fae'],night:['Night','#40558f'],cave:['Underground','#6b6257'],blood:['Blood moon','#b04a3e'],
} as const;
export type Light=keyof typeof lights;
export const weathers={none:'Clear',rain:'Rain',storm:'Storm',snow:'Snow',blizzard:'Blizzard',leaves:'Autumn leaves',wind:'Harsh wind',mist:'Drifting mist',embers:'Embers'} as const;
export const weatherIcons:Record<Weather,string>={none:'sun',rain:'cloud-rain',storm:'cloud-lightning',snow:'snowflake',blizzard:'cloud-snow',leaves:'leaf',wind:'wind',mist:'waves',embers:'flame'};
export type Weather=keyof typeof weathers;

type Mood={light:Light;lightStrength:number;weather:Weather;wind:number};
/** Choosing a light or a weather starts it at its usual look. Older maps can hold another tint or wind. */
export function setLight(scene:Mood,light:Light){scene.light=light;scene.lightStrength=70}
export function setWeather(scene:Mood,weather:Weather){scene.weather=weather;scene.wind=20}
