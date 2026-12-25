// The school of magic icons from the Wayfarer website (public/spell-icons.js), so both show the same one.
// They are pictures, so they keep their own colours in every palette.
const path=(d:string,fill='#fff')=>'<path d="'+d+'" fill="'+fill+'"/>';
const stroke=(d:string,width=6)=>'<path d="'+d+'" fill="none" stroke="#fff" stroke-width="'+width+'"/>';
const seal=(base:string,shadow:string,glyph:string,tilt:number,scale=1)=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" aria-hidden="true" focusable="false" stroke-linecap="round" stroke-linejoin="round">'+
 '<g transform="rotate('+tilt+' 50 50)">'+
 path('M7 48L9 37L10 39Q13 24 27 17L24 17L37 11L35 10L48 9L45 7Q65 5 76 17L80 18L78 19L85 27L86 25Q93 38 92 51L94 48L91 64L89 62Q85 77 72 84L76 84L62 90L63 88L49 93L46 91Q25 91 14 72L14 76L9 65L11 65L6 55L8 57Z',base)+
 path('M10 59Q30 88 64 78Q83 73 91 46L92 54L93 51Q91 73 70 84L75 83L62 89L63 87L49 92L46 90Q20 89 10 59Z',shadow)+
 path('M11 27Q17 10 42 5L35 8Q12 18 9 34L8 32ZM23 87L44 94L40 92L62 95Q40 100 23 87ZM60 4Q85 8 94 36L90 30L92 38Q87 14 60 4ZM84 81L91 68L92 72L97 56Q96 71 84 81ZM3 55L5 40L6 49L5 57ZM18 79L20 79L21 82ZM94 37L97 39L95 42Z',base)+
 '</g><g transform="translate(50 50) scale('+scale+') translate(-50 -50)">'+glyph+'</g></svg>';
const marks:Record<string,string>={
 abjuration:seal('#297fb5','#215a93',
  stroke('M29 22C24 39 35 50 50 50S76 39 71 22M50 21V80M50 50C33 50 33 70 50 70S67 50 50 50',5.5),-8),
 conjuration:seal('#b47a21','#8b4b20',
  path('M18 16Q23 31 35 41H65Q77 31 82 16Q82 30 71 43L50 86L29 43Q18 30 18 16ZM38 47L50 73L62 47Z')+
  stroke('M29 57C42 49 55 66 70 54',5),25,0.86),
 divination:seal('#647f94','#394966',
  stroke('M23 64C20 78 36 82 37 68C38 36 49 26 69 26Q77 26 70 19M42 46Q53 36 75 38',6),74,0.92),
 enchantment:seal('#b94c77','#883055',
  stroke('M18 31H48M33 21V78M33 53C35 37 52 35 51 52C66 33 78 50 63 61L50 72C62 87 83 67 72 62Q66 59 63 68',5.5),-52,0.92),
 evocation:seal('#c34836','#902841',
  stroke('M20 50Q50 27 80 50Q50 73 20 50Z',5.5)+stroke('M8 50H92M50 14V86',5.5)+path('M76.7 41.2L83.1 27.8L72.2 37.9ZM72.2 62.1L83.1 72.2L76.7 58.8ZM67.2 35.8L69.7 18.2L61.9 34.2ZM61.9 65.8L69.7 81.8L67.2 64.2ZM38.1 34.2L30.3 18.2L32.8 35.8ZM32.8 64.2L30.3 81.8L38.1 65.8ZM27.8 37.9L16.9 27.8L23.3 41.2ZM23.3 58.8L16.9 72.2L27.8 62.1Z'),12,0.9),
 illusion:seal('#8060bc','#56408e',
  path('M10 55Q38 16 81 43Q87 46 90 39Q89 52 76 47Q40 29 10 55Z')+
  path('M15 51Q45 72 82 38Q56 78 15 51ZM36 38C33 62 64 55 57 35L51 35C54 49 41 51 42 37Z')+
  path('M23 54L16 63L27 56ZM31 58L27 69L36 59ZM42 60L42 72L47 60ZM54 58L58 70L59 56ZM65 53L73 62L69 50ZM75 46L85 54L78 44Z'),39,0.90),
 necromancy:seal('#387b64','#214d49',
  stroke('M17 54C12 65 37 72 34 57C33 51 27 45 32 39C41 27 76 31 68 52C57 74 89 68 83 55',7),-22),
 transmutation:seal('#a96635','#73412c',
  path('M33 26H40V80L30 68Q33 65 33 55ZM58 26H65V75L58 72Z')+
  stroke('M18 25H72C84 25 72 35 73 39Q74 44 81 41',5.5),66,0.90),
 biomancy:seal('#288887','#175b69',
  stroke('M50 40Q34 40 27 21Q45 19 50 40M50 36Q62 30 74 14Q55 13 50 36',5)+
  stroke('M50 40C35 46 35 54 50 60S65 74 50 80M50 40C65 46 65 54 50 60S35 74 50 80',5.5)+
  stroke('M42 50H58M42 70H58',4)+stroke('M40 84H60',5.5),-31,0.95),
 psionic:seal('#5765b7','#3d397f',
  stroke('M21 34Q37 36 37 51T50 66Q63 66 63 51T79 34M50 23V78'),-57),
 unknown:seal('#73667b','#4a425e',
  stroke('M50 32Q39 24 22 27V67Q39 64 50 73Q61 64 78 67V27Q61 24 50 32V73',5),50)
};
const codes:Record<string,string>={a:'abjuration',c:'conjuration',d:'divination',e:'enchantment',v:'evocation',i:'illusion',n:'necromancy',t:'transmutation',bm:'biomancy',p:'psionic',psionics:'psionic'};

/** The icon for a school, as SVG. A school it doesn't know gets a book. */
export function schoolIcon(school:unknown):string{
  const key=String(school??'').trim().toLowerCase();
  return Object.hasOwn(marks,key)?marks[key]:Object.hasOwn(codes,key)?marks[codes[key]]:marks.unknown;
}
