// Original charges in a 100 × 100 square. The same paths draw the picker and the saved picture.
export const emblems:Record<string,string>={
  Stag:'M48 49 37 37Q21 37 12 23L7 5 17 18 22 3 24 22 33 28 31 10 42 34 50 40 58 34 69 10 67 28 76 22 78 3 83 18 93 5 88 23Q79 37 63 37L52 49 68 44 91 40Q83 55 68 57L61 77 59 89 50 96 41 89 39 77 32 57Q17 55 9 40L32 44ZM36 56 44 66 45 59ZM64 56 56 66 55 59ZM45 84 50 89 55 84Z',
  Flame:'M49 2Q84 17 70 47Q81 43 83 30C111 78 69 94 58 96Q73 75 52 54Q51 69 43 72Q45 60 37 57Q26 78 42 96C10 90 2 57 19 37Q19 51 31 53Q20 33 43 16Q40 30 48 35Q60 17 49 2Z',
  Raven:'M52 27Q59 5 74 12L94 24 74 25Q61 37 64 61L81 88 59 77 62 97 44 79 31 95 34 72 13 84 29 61 6 66 25 48 5 43 28 38 6 12Q37 17 52 27ZM61 19 70 17 67 22ZM19 24 46 43 48 38ZM22 49 42 50 38 55Z',
  Crown:'M6 26 30 48 25 18 43 38 50 4 57 38 75 18 70 48 94 26 82 71H18ZM50 43 42 56 50 66 58 56ZM24 55 28 65 34 61ZM76 55 72 65 66 61ZM18 77H82V86H18Z',
  Tower:'M22 8H34V20H44V8H56V20H66V8H78V30L71 38 76 81 85 87V93H56V73Q50 63 44 73V93H15V87L24 81 29 38 22 30ZM30 29V33H70V29ZM47 45V59H53V45Q50 39 47 45Z',
  Sun:'M50 0 56 22 74 7 69 30 92 25 77 43 100 50 77 57 92 75 69 70 74 93 56 78 50 100 44 78 26 93 31 70 8 75 23 57 0 50 23 43 8 25 31 30 26 7 44 22ZM50 25A25 25 0 1 0 50 75 25 25 0 1 0 50 25M50 31A19 19 0 1 0 50 69 19 19 0 1 0 50 31',
  Blade:'M50 1 60 20 56 63 78 57 86 66 60 70 54 76 54 84 59 90 50 99 41 90 46 84 46 76 40 70 14 66 22 57 44 63 40 20ZM50 14 47 25 50 60 53 25Z',
  Moon:'M62 6A45 45 0 1 0 94 63A36 36 0 1 1 62 6ZM68 12 73 32 91 37 73 42 68 61 63 42 45 37 63 32Z',
  Serpent:'M66 13 83 20 63 28 47 23Q22 26 37 36C61 48 94 43 87 71Q81 90 48 90L44 98 40 90Q11 85 9 63 24 78 41 76L45 57Q4 50 12 24Q19 3 51 8ZM53 59 50 76Q88 68 53 59ZM58 17 66 19 60 21Z',
  Lily:'M50 2Q27 26 43 50L39 54C22 14 -8 42 15 63Q12 43 35 60L65 60Q88 43 85 63C108 42 78 14 61 54L57 50Q73 26 50 2ZM30 64H70V71H30ZM39 75Q38 83 25 83Q37 91 45 80L50 98 55 80Q63 91 75 83Q62 83 61 75Z',
  Moth:'M47 30 34 7 48 21 50 16 52 21 66 7 53 30Q66 15 97 14Q97 43 74 52L92 61Q75 83 57 73L50 95 43 73Q25 83 8 61L26 52Q3 43 3 14Q34 15 47 30ZM14 25 41 49 36 35ZM86 25 59 49 64 35ZM23 63 40 66 43 57ZM77 63 60 66 57 57Z',
  Eye:'M2 50Q50 -6 98 50Q50 106 2 50ZM13 50Q50 12 87 50Q50 88 13 50ZM50 32A18 18 0 1 0 50 68 18 18 0 1 0 50 32M50 36 45 50 50 64 55 50ZM42 17 50 1 58 17ZM42 83 50 99 58 83Z'
};
export const patterns=['Plain','Split','Quartered','Diagonal'] as const;
export const frames=['None','Ring','Stars','Rays'] as const;
// Artwork colours are independent of the interface palette.
export const colours=[
  ['#71071c','#400c1e','#ffcb60'],['#193958','#102237','#fff1cf'],
  ['#214719','#112f23','#dbf7a3'],['#34353a','#1b1c21','#f3c665'],
  ['#e8cc98','#c9a473','#4a2027'],['#43274d','#261a36','#edbbd7'],
  ['#155556','#0c363c','#ffc584'],['#202330','#0f1016','#ece6cf']
];
export type Arms={emblem:string;pattern:typeof patterns[number];frame:typeof frames[number];field:string;second:string;ink:string};
export function palette(i:number){
  const [field,second,ink]=colours[i];
  return {field,second,ink};
}
export function design(input:unknown):Arms{
  const a=input as Partial<Arms>|null;
  const valid=(v?:string)=>v&&/^#[0-9a-f]{6}$/i.test(v);
  if(a?.emblem&&Object.hasOwn(emblems,a.emblem)&&a.pattern&&patterns.includes(a.pattern)&&a.frame&&frames.includes(a.frame)
    &&valid(a.field)&&valid(a.second)&&valid(a.ink)){
    return {emblem:a.emblem,pattern:a.pattern,frame:a.frame,field:a.field!,second:a.second!,ink:a.ink!};
  }
  return {emblem:'Stag',pattern:'Plain',frame:'None',...palette(0)};
}

export function drawArms(canvas:HTMLCanvasElement,a:Arms){
  const c=canvas.getContext('2d')!;
  c.setTransform(canvas.width/300,0,0,canvas.height/100,0,0);
  c.fillStyle=a.field;
  c.fillRect(0,0,300,100);
  c.fillStyle=a.second;
  if(a.pattern==='Split')c.fillRect(150,0,150,100);
  if(a.pattern==='Quartered'){c.fillRect(0,0,150,50);c.fillRect(150,50,150,50)}
  if(a.pattern==='Diagonal')c.fill(new Path2D('M0 0H50L175 100H125ZM125 0H175L300 100H250Z'));
  c.fillStyle=c.strokeStyle=a.ink;
  c.translate(150,50);
  if(a.frame==='Ring'){
    for(const r of [44,46]){
      c.lineWidth=r===44?1.5:.5;
      c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke();
    }
    c.scale(.68,.68);
  }
  if(a.frame==='Stars')for(const side of [-1,1]){
    c.save();c.translate(62*side,0);
    c.fill(new Path2D('M0 -12 3 -3 10 0 3 3 0 12 -3 3 -10 0 -3 -3Z'));
    c.fill(new Path2D('M0 -27 3 -22 0 -17 -3 -22ZM0 27 3 22 0 17 -3 22Z'));
    c.restore();
  }
  if(a.frame==='Rays'){
    c.save();
    for(let i=0;i<40;i++){
      c.rotate(Math.PI/20);
      c.fill(new Path2D(i%2?'M-1 34 0 42 1 34Z':'M-1.3 34 0 48 1.3 34Z'));
    }
    c.restore();c.scale(.65,.65);
  }
  c.scale(.85,.85);c.translate(-50,-50);
  c.fill(new Path2D(emblems[a.emblem]),'evenodd');
}
