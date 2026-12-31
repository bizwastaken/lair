// A handout is one quoted block of a regular note. Everything after it (including
// GM notes) stays in the original document and never enters the player picture.
export const styles=['Parchment','Letter','Wanted','Missing','Notice','Scroll','Broadsheet','Menu','Invitation','Journal','Map scrap'];
export const ink={Brown:'#442814',Black:'#211e1b',Blue:'#203e67',Red:'#822e26',Green:'#26452b'};
export const seals={None:'',Red:'#9c3127',Black:'#322a28',Gold:'#be872e',Green:'#335836'};
export const fonts={Book:'Georgia, serif',Print:'Arial, sans-serif',Handwriting:'"Segoe Print", "Bradley Hand", cursive',Typed:'monospace'};
export const ages=['New','Worn','Old','Torn'];
export type Paper={style:string;ink:keyof typeof ink;seal:keyof typeof seals;font:keyof typeof fonts;age:string;folds:boolean;private:boolean};
export type Sheet=Paper & {title:string;subtitle:string;signed:string;text:string};
export function paper(value:unknown):Paper{
  const a=value as Partial<Paper>|null;
  return {style:a?.style&&styles.includes(a.style)?a.style:'Parchment',
    ink:a?.ink&&Object.hasOwn(ink,a.ink)?a.ink:'Brown',
    seal:a?.seal&&Object.hasOwn(seals,a.seal)?a.seal:'None',
    font:a?.font&&Object.hasOwn(fonts,a.font)?a.font:'Book',
    age:a?.age&&ages.includes(a.age)?a.age:'New',folds:!!a?.folds,private:!!a?.private};
}
export function readSheet(body:string,settings:unknown){
  const look=paper(settings);
  const start=/^> ?\[!(handout|quote|secret)\][+-]?[^\n]*(?:\n(?!> ?\[!)[>][^\n]*)*/i.exec(body);
  if(!start)return;
  const [head,...lines]=start[0].split('\n').map(l=>l.replace(/^> ?/,'').trimEnd());
  const title=head.replace(/^\[!\w+\][+-]?\s*/,'');
  const italic=(s:string)=>/^\*([^*]+)\*$/.exec(s)?.[1]??'';
  const subtitle=lines.length>1?italic(lines[0]??''):'';
  if(subtitle)lines.shift();
  const signed=italic(lines.at(-1)??'');
  if(signed)lines.pop();
  const sheet:Sheet={...look,title,subtitle,signed,text:lines.join('\n').trim(),private:look.private||start[1].toLowerCase()==='secret'};
  return {sheet,tail:body.slice(start[0].length)};
}
export function writeSheet(sheet:Sheet,tail=''){
  const body=[sheet.subtitle?'*'+sheet.subtitle+'*':'',sheet.text.trim(),sheet.signed?'*'+sheet.signed+'*':''].filter(Boolean).join('\n\n');
  return '> [!'+(sheet.private?'secret]-':'handout]')+' '+sheet.title.trim()+'\n'+body.split('\n').map(s=>'> '+s).join('\n')+tail;
}
export function shareable(s:Sheet){
  return !s.private&&!/\[!(?:secret|dm|gm|hidden)\]|%%|DM eyes only/i.test([s.title,s.subtitle,s.text,s.signed].join('\n'));
}

const plain=(s:string)=>s.replace(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g,(_,name,label)=>label||name)
  .replace(/\*\*([^*]+)\*\*|__([^_]+)__/g,'$1$2').replace(/(?:^|\s)[*_]([^*_]+)[*_](?=\s|$)/g,' $1').trim();

// Render at twice the design resolution for both the preview and the exported PNG.
export function paintSheet(canvas:HTMLCanvasElement,s:Sheet){
  const c=canvas.getContext('2d')!;
  const menu=s.style==='Menu',poster=['Wanted','Missing','Notice'].includes(s.style);
  const news=s.style==='Broadsheet',letter=s.style==='Letter',journal=s.style==='Journal';
  const inkColour=ink[s.ink],accent='#8c3922';
  const face=fonts[s.font];
  const width=600,pad=54;
  const draw:(()=>void)[]=[];
  let y=55;
  function words(str:string,font:string,line:number,align:'left'|'center'|'right'='left',colour=inkColour,space=492){
    c.font=font;
    const rows:string[]=[];
    let row='';
    for(const word of plain(str).split(/\s+/)){
      if(row&&c.measureText(row+' '+word).width>space){rows.push(row);row=''}
      row+=(row?' ':'')+word;
    }
    if(row)rows.push(row);
    for(const text of rows){
      const top=y;
      draw.push(()=>{
        c.fillStyle=colour;c.font=font;c.textAlign=align;
        c.fillText(text,align==='center'?300:align==='left'?pad:width-pad,top+line*.77,space);
      });
      y+=line;
    }
  }
  function rule(){
    const at=y;
    draw.push(()=>{c.fillStyle=accent;c.fillRect(pad,at,492,1.2);c.fillRect(295,at-2,10,5)});
    y+=14;
  }
  if(poster){words(s.style.toUpperCase(),'bold 62px Georgia',76,'center',accent);rule()}
  if(news||menu||s.style==='Invitation')rule();
  words(s.title||'Untitled',((letter||s.style==='Invitation')?'italic ':'bold ')+(news?'40':'33')+'px Georgia',43,letter?'left':'center');
  if(s.subtitle)words(s.subtitle,'italic 17px Georgia',27,'center');
  y+=14;
  if(!letter&&!journal)rule();
  y+=5;
  for(const raw of s.text.split('\n')){
    const line=raw.trim().replace(/^[-*] /,menu?'':'• ');
    if(!line){y+=10;continue}
    if(/^\*\*[^*]+\*\*$|^#{1,5} /.test(line)||(menu&&line.endsWith(':'))){
      words(line.replace(/^#+ /,'').replace(/:$/,''),'bold 21px Georgia',32,menu?'center':'left',accent);
      continue;
    }
    const row=menu?/^(.*?)\s+[·|]\s+([^·|]{1,20})$/.exec(line):null;
    if(row){
      const at=y;
      words(row[1],'17px '+face,26,'left',inkColour,396);
      const end=y;
      y=at;words(row[2],'bold 16px '+face,26,'right',inkColour,86);y=Math.max(y,end);
    }else words(line,'18px '+face,28,s.style==='Invitation'?'center':'left');
  }
  if(s.signed){y+=24;words(s.signed,'italic 21px Georgia',29,menu?'center':'right')}
  if(s.seal!=='None')y+=86;
  const h=Math.max(460,y+54);
  canvas.width=1200;canvas.height=h*2;
  c.scale(2,2);
  let seed=311;
  const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
  if(s.age==='Torn'){
    c.beginPath();
    for(let x=0;x<=600;x+=6)c.lineTo(x,10*rnd());
    for(let t=0;t<h;t+=7)c.lineTo(600-8*rnd(),t);
    for(let x=600;x>=0;x-=6)c.lineTo(x,h-12*rnd());
    for(let t=h;t>0;t-=7)c.lineTo(7*rnd(),t);
    c.clip();
  }
  c.fillStyle=s.age==='Old'?'#d4b17b':news?'#eee6d2':letter?'#fcf5df':s.style==='Map scrap'?'#e5c48e':'#f5e3bb';c.fillRect(0,0,width,h);
  if(s.age!=='New'){
    for(let i=0;i<120;i++){
      c.beginPath();c.arc(rnd()*600,rnd()*h,rnd()*44,0,2*Math.PI);c.fillStyle='rgba(133,78,29,.026)';c.fill();
    }
    for(let i=0;i<20;i++){c.strokeStyle='rgba(90,48,16,.045)';c.strokeRect(i,i,width-2*i,h-2*i)}
  }
  if(s.folds)for(const pos of [h/3,2*h/3]){
    c.fillStyle='rgba(80,40,12,.16)';c.fillRect(0,pos,600,2);
    c.fillStyle='rgba(255,255,255,.44)';c.fillRect(0,pos+2,600,2);
  }
  if(journal)for(let t=97;t<h-36;t+=28){c.fillStyle='rgba(43,64,99,.13)';c.fillRect(30,t,540,1)}
  if(s.style==='Scroll'){
    for(const top of [10,h-29]){c.fillStyle='#aa7040';c.fillRect(8,top,584,19);c.fillStyle='#dbae70';c.fillRect(9,top+3,582,11)}
  }else if(!letter&&!journal){
    c.strokeStyle=inkColour;c.lineWidth=poster?5:1.6;c.strokeRect(21,21,558,h-42);
    if(!news)c.strokeRect(28,28,544,h-56);
    for(const x of [25,575])for(const t of [25,h-25]){
      c.save();c.translate(x,t);c.rotate(Math.PI/4);c.fillStyle=accent;c.fillRect(-6,-6,12,12);c.restore();
    }
  }
  draw.forEach(f=>f());
  if(s.seal!=='None'){
    c.translate(505,h-82);c.fillStyle=seals[s.seal];c.beginPath();c.arc(0,0,31,0,Math.PI*2);c.fill();
    c.lineWidth=1.5;c.strokeStyle='#f1d194';c.beginPath();c.arc(0,0,25,0,Math.PI*2);c.stroke();
    c.font='bold 26px Georgia';c.textAlign='center';c.fillStyle=c.strokeStyle;c.fillText((s.signed||s.title||'✦')[0].toUpperCase(),0,9);
  }
}
