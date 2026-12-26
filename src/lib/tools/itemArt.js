// @ts-nocheck
// The inventory pictures drawn for the Wayfarer website, and how it picks one for an item.
// Copied from its public/item-delivery.js, so an item looks the same in both.
/* eslint-disable */
const gold='#ffdc94',ink='#28283e',cream='#fff2ca',brass='#b97439',mint='#5bd3bf',red='#c6464e'
const path=(d,fill='none',stroke=gold,w=3)=>'<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+w+'"/>',flat=(d,f)=>path(d,f,'none'),glint=(x,y,r=10)=>'<g transform="translate('+x+' '+y+') scale('+r/10+')">'+flat('M0 -12L2 -2L10 0L2 2L0 12L-2 2L-10 0L-2 -2Z',cream)+'</g>'
const art=(v,a=0)=>'<svg viewBox="0 0 144 168" stroke-linecap="round" stroke-linejoin="round"><g transform="rotate('+a+' 72 84)">'+v+'</g></svg>'
const items=[
['Scroll of Embers','Spell scroll',art(
path('M23 21H114Q134 21 129 48H111V132Q109 149 96 149H26L32 43Z','#a15c34')+
path('M106 21Q94 25 95 45V130H24V42Q24 21 37 21Z','#efbb72')+
flat('M31 31H86V119H31Z','#ffe1a2')+
path('M96 149H26Q13 149 13 124H83Q83 149 96 149Z','#d3894b')+
path('M42 47H74M42 56H65M42 66H74M42 104H69', 'none','#965331',4)+
path('M24 73H95V89H24Z',red)+path('M72 91L66 121L80 114L91 123L92 90Z','#942e47')+
path('M64 70L77 62L93 67L100 83L91 98L74 100L62 88Z',red)+glint(81,81,11)+path('M21 132Q23 140 30 140', 'none',cream),22)],
['Ring of Tides','Jewellery',art(
path('M22 95C22 23 122 23 122 95C122 166 22 166 22 95ZM39 95C39 141 105 141 105 95C105 48 39 48 39 95Z',brass)+
path('M26 96C30 152 114 152 118 96','none','#ffca67',7)+
path('M21 93L12 53L51 65L39 84Z M123 93L132 53L93 65L105 84Z','#d89646')+
path('M34 53L52 26H92L110 53L72 91Z','#197780')+
flat('M34 53L52 26H92L110 53Z',mint)+flat('M56 53L72 26L88 53L72 88Z','#aaf6dd')+
path('M34 53H110M52 26L56 53L72 89L88 53L92 26','none',gold,2)+glint(48,35,13)+glint(114,114,8),-21)],
['Starfall','Longsword',art(
path('M61 114L59 32L72 5L85 32L83 114Z','#76a6cc')+
flat('M72 10L61 33L63 108H72Z','#def5f6')+path('M72 35V92','none','#477498',3)+
path('M65 110H79V148H65Z','#693a42')+path('M65 122L79 116M65 133L79 127M65 144L79 138')+
path('M30 92L48 101L72 97L96 101L114 92L106 111L72 117L38 111Z',brass)+
path('M72 88L86 107L72 125L58 107Z','#29719f')+glint(72,107,8)+
path('M72 142L83 152L72 163L61 152Z','#66cbd3')+glint(88,40,10),36)],
['Moonwell Elixir','Potion',art(
path('M57 10H87L83 30H61Z',brass)+path('M56 29H88V60L129 125Q141 149 115 149H29Q3 149 15 125L56 60Z','#303854')+
path('M45 88Q64 80 77 89T104 96L123 129Q131 141 113 141H31Q14 141 22 128Z','#5052b6')+
flat('M23 130Q65 130 106 102L122 131Q126 140 112 140H31Q20 140 23 130Z','#8386ee')+
path('M49 24H95V38H49ZM55 49H89V57H55Z',brass)+path('M72 47L81 55L72 66L63 55Z',mint)+
flat('M76 96C53 95 48 129 73 132Q88 132 91 117C71 129 61 106 76 96Z',cream)+glint(88,106,7)+
path('M54 75L33 111M27 121L25 125','none',cream,5)+glint(106,60,9),-9)],
['Warden’s Key','Wondrous item',art(
path('M63 66H81V109H103V121H94V132H104V145H81V154H63Z',brass)+path('M70 90V144','none','#ffcc69',5)+
path('M44 47Q25 18 59 22Q72 -3 85 22Q119 18 100 47Q118 72 87 71L72 85L57 71Q26 72 44 47Z','#c58a42')+
path('M72 21L94 47L72 73L50 47Z','#285958')+flat('M72 25L90 47L72 66Z',mint)+glint(72,47,11)+path('M55 80H89V90H55Z','#674139')+glint(105,85,9),39)],
['Field Journal','Adventuring gear',art(
path('M25 25L110 16L123 30V141L38 152L23 139Z','#784334')+
path('M24 129L109 118L123 134L123 141L38 152Q20 146 24 129Z','#ffdda7')+
path('M21 133V36Q21 26 31 25L118 15V123L33 134Q23 135 21 141Z','#397577')+
path('M40 25V132M25 47L39 45M25 113L39 111')+path('M49 37L108 30V111L49 119Z','#22414d',gold,2)+
path('M78 45L84 65L101 71L84 79L78 102L72 80L55 76L71 67Z','#d09b4f')+glint(78,73,9)+
path('M87 132L103 130V159L95 151L87 161Z',red)+path('M108 65L124 63V81L108 83Z',brass),-12)]
]
const healing='<svg class=flask viewBox="0 0 144 168" stroke="#ffde97" stroke-linejoin="round" stroke-width="3"><path fill="#a9683f" d="M53 10h38l-4 22H57z"/><path fill="#303654" d="M53 29h38v29Q144 85 118 135Q109 151 89 156H55Q9 145 21 94Q25 73 53 58Z"/><path fill="#b33450" d="M30 92Q46 81 72 92T114 91Q131 134 87 148H57Q20 136 30 92Z"/><path fill="#f25d63" stroke="none" d="M30 94Q70 104 97 122L108 131Q76 159 43 139Q22 122 30 94Z"/><path d="M45 25H99V39H45ZM52 48H92V56H52Z" fill="#c78644"/><path d="M49 74Q31 86 33 108M38 117l4 8" fill="none" stroke="#fff4d4" stroke-linecap="round" stroke-width="5"/><path d="M66 99H78V112H91V124H78V137H66V124H53V112H66Z" fill="#fff4d4" stroke="none"/><path fill="#80d4cf" d="M72 43L81 52L72 64L63 52Z"/></svg>'
const shield=art(path('M13 32L72 9L131 32Q133 121 72 158Q11 121 13 32Z','#9f6136')+path('M24 40L72 21L120 40Q121 112 72 145Q23 112 24 40Z','#33465c')+flat('M72 23L118 41Q118 110 72 143Z','#477484')+glint(72,79,35)+path('M72 61L82 79L72 97L62 79Z','#ee8554'))
const bag=art(path('M51 33V22Q72 1 93 22V33Z',brass)+path('M19 71H125L133 140H11Z','#784132')+path('M25 51H119V145H25Z','#994f36')+path('M20 37Q72 17 124 37V76L72 91L20 76Z','#bb7240')+path('M39 100H105V134H39ZM61 67H83V95H61Z','#713d33')+glint(72,80,9))
const gem=art(path('M8 65L39 28H105L136 65L72 143Z','#396393')+flat('M10 64L39 30H104L134 64Z','#7fdfe1')+flat('M44 65L72 30L100 65L72 139Z','#80a9f8')+path('M9 65H135M39 28L44 65L72 143L100 65L105 28')+glint(41,51,15))
const chest=art(path('M13 64L32 29L56 18Q72 55 88 18L112 29L131 64L111 85L106 141L72 155L38 141L33 85Z','#496080')+path('M32 30L72 58L112 30L99 96L72 114L45 96Z','#64929d')+path('M37 109L72 125L107 109V123L72 139L37 123Z',brass)+glint(72,81,17))
const amulet=art(path('M19 12Q73 160 125 12M38 14L72 79L106 14')+path('M72 66L109 103L72 155L35 103Z',brass)+path('M72 78L98 104L72 141L46 104Z','#18736b')+glint(72,106,14))
const wand=art(path('M67 55L72 157L80 55Z',brass)+path('M47 33L72 56L97 33L85 71H59Z',brass)+path('M72 9L88 33L72 55L56 33Z','#946acb')+glint(70,30,10)+glint(101,20,8),33)
const coin=art(path('M72 22A62 62 0 1 0 72.1 22Z',brass)+path('M72 35A49 49 0 1 0 72.1 35Z','#91522e')+glint(72,85,32)+glint(112,42,11))
const torch=art(path('M57 77H87L77 155H67Z',brass)+path('M48 76Q29 48 65 11Q64 33 83 40L91 23Q126 61 91 83Z','#d94b32')+flat('M61 76Q50 55 72 42Q70 54 82 57L87 49Q96 66 84 76Z',cream)+path('M48 78H96V91H48ZM56 99H88V108H56Z','#674432'),18)
const handle=path('M65 48H79V149L72 155L65 149Z','#965533')+path('M65 102L79 95M65 115L79 108M65 128L79 121M64 142H80')
const axe=art(handle+path('M17 11Q72 43 127 11Q143 47 124 78Q72 43 20 78Q2 47 17 11Z','#6591aa')+flat('M18 15Q14 43 31 68L21 74Q4 43 18 15ZM126 15Q130 43 113 68L123 74Q140 43 126 15Z',cream)+path('M62 19H82V66H62Z',brass)+glint(72,43),31)
const hammer=art(handle+path('M17 22H124V67H17Z','#436283')+path('M12 16H34V73H12ZM107 16H129V73H107Z','#91b2c8')+path('M72 20L97 45L72 70L47 45Z',brass)+glint(72,45,14),30)
const mace=art(handle+path('M72 8L107 35L98 66L72 84L46 66L37 35Z','#446886')+path('M72 8L87 35L82 66L72 84L62 66L57 35Z','#8aafc3')+path('M51 66H93V77H51Z',brass)+glint(64,29,9),31)
const spear=art(handle+path('M72 4L91 49L72 68L53 49Z','#89bad9')+flat('M72 8V64L55 49Z',cream)+path('M63 63H81V73H63Z',brass),37)
const bow=art(path('M36 12L112 86L36 156','none',cream,2)+path('M36 12Q132 84 36 156Q108 85 36 12Z',brass)+path('M68 65H83V103H68Z','#7d433b')+path('M18 85H128M18 75L32 85L18 95')+path('M108 73L133 85L108 97Z',mint),-30)
const boots=art(path('M33 24H99L88 96Q91 108 122 116Q136 123 131 141H70L59 132V141H24L29 108L42 99Z','#a15836')+path('M24 15H108V42H24ZM36 81H93V98H36Z','#77363c')+path('M61 78H82V101H61Z',brass)+path('M26 133H60M71 133H130M72 51L86 57M72 62L86 68'),-13)
const cloak=art(path('M41 62Q38 14 72 9Q106 14 103 62L134 135L101 151L73 138L37 151L11 135Z','#97344c')+path('M72 26Q47 32 47 57L72 68L97 57Q97 32 72 26Z',ink)+path('M41 62L72 78L103 62M53 90L36 145M87 88L100 145')+glint(72,78,13))
const hat=art(path('M21 101Q27 25 73 17Q126 27 127 101L117 129L90 146L83 112L108 85L77 95L72 149L62 95L34 85L59 112L52 146L25 129Z','#577b98')+path('M72 10L82 22L75 76H67L62 22Z',brass)+glint(73,56,11))
const box=art(path('M13 63Q13 30 46 30H98Q131 30 131 63V137H13Z','#9c5936')+path('M13 71H131V84H13ZM27 32H40V136H27ZM104 32H117V136H104Z',brass)+path('M56 68H88V104H56Z',ink)+glint(72,86))
// Compact travel gear. Reuse silhouettes at inventory and delivery sizes.
const linen='#f7dca6',blue='#679dbe',leather='#955431',plum='#783e62',iron='#7186a2'
const blanket=art(path('M23 32Q23 17 38 17H104Q121 17 121 38V142H23Z','#53788b')+path('M23 53H121V137Q121 151 104 151H36Q23 151 23 135Z','#759ba0')+path('M35 40H119M33 29H110M25 115H120M25 124H120')+path('M46 17H62V150H46ZM89 17H105V150H89Z',leather)+path('M42 62H65V82H42ZM85 62H108V82H85Z',ink),12)
const water=art(path('M56 10H88V37H56Z',leather)+path('M52 31H92V59L119 81V131L97 153H47L25 131V81L52 59Z','#467798')+path('M36 93Q62 81 79 91T108 93V126L93 142H50L36 126Z','#7ad3e2')+path('M47 27H97V44H47ZM52 51H92V59H52Z',brass)+flat('M66 73H78V89H94V101H78V128H66V101H50V89H66Z',cream)+glint(111,57),-8)
const lamp=art(path('M46 48V32A26 26 0 0 1 98 32V48','none',gold,6)+path('M32 60H112L103 131H41Z','#b44e26')+path('M20 61L49 30H95L124 61ZM40 130H104L119 148H25Z',leather)+path('M52 109Q42 93 75 69Q72 82 86 89Q106 115 73 122Q54 121 52 109Z','#ffbf4a')+glint(71,102,15)+path('M37 52H107M36 139H108'))
const supplies=art(path('M29 84Q-1 47 33 27Q54 10 75 40L105 93Z','#d38949')+path('M22 36L44 46M18 53L35 61M44 27L61 35','none',cream,6)+path('M94 64Q89 24 114 14Q124 47 94 64Z','#71974a')+path('M91 48C131 25 149 88 102 109L67 96Q43 36 91 48Z',red)+path('M13 77Q70 98 131 77L113 144H31Z',leather)+path('M17 100L127 100M26 124H118M52 87L56 144M92 87L88 144')+glint(113,61,7))
const robe=art(path('M50 18H94L119 29L139 86L113 100L102 77L120 149H24L42 77L31 100L5 86L25 29Z','#723957')+path('M48 19L72 80L98 19L72 9Z',ink)+path('M44 18L68 81L53 148H90L77 81L100 18L72 66Z','#ab6073')+path('M42 75H102V88H42Z',brass)+glint(72,81,11))
const tinder=art(path('M17 95L21 36L106 16Q123 15 124 33V84Z',leather)+path('M32 47L113 29V70L32 85Z',ink)+path('M9 92L106 68L135 94L42 124Z',iron)+path('M9 92L42 112L135 90V127L42 153L9 131Z','#a76739')+path('M42 112V153M69 107L89 102V121L69 126Z')+path('M37 89L50 61L76 91Z','#adc5d5')+glint(88,57,16)+glint(69,37,7))
const pack=art(path('M27 52H117V147H27Z',leather)+path('M12 83H30V139H12ZM114 83H132V139H114Z','#864638')+path('M23 56H121V91L72 106L23 91Z','#356265')+path('M25 17H119Q140 17 133 48L120 57H25Q1 53 10 28Z',blue)+path('M36 15H51V59H36ZM93 15H108V59H93Z',brass)+path('M61 89H83V116H61Z',ink)+glint(72,101))
const rope=art(path('M88 84C74 113 37 79 66 63C99 41 130 96 91 116C37 145 1 73 43 40C104 -5 169 82 107 131Q80 153 115 154','none',gold,17)+path('M88 84C74 113 37 79 66 63C99 41 130 96 91 116C37 145 1 73 43 40C104 -5 169 82 107 131Q80 153 115 154','none',brass,10)+path('M23 50L40 32L75 74L58 88Z',red))
const tent=art(path('M5 135L57 33L96 19L140 119L89 141Z','#608785')+path('M5 135L57 33L89 141Z','#bf643a')+path('M27 136L55 69L67 138Z',ink)+path('M39 20L58 37L71 12M91 142L133 146'))
const leaf=art(path('M62 135Q85 22 131 21Q122 86 69 95M61 119Q9 112 14 56Q65 73 61 119M62 78Q22 49 56 9Q90 47 62 78Z','#639868')+path('M62 50V149M34 89L64 126M64 99L106 53')+path('M38 121H87V135H38Z',red),17)
const hourglass=art(path('M30 25H114Q113 64 80 84Q113 102 114 143H30Q31 102 64 84Q31 64 30 25Z',ink)+path('M20 13H124V28H20ZM20 139H124V154H20Z',brass)+flat('M42 51H102L72 86ZM38 134L72 109L106 134Z',gold)+path('M72 83V115'),12)
const map=art(path('M10 34L51 16L93 32L134 16V132L93 149L51 132L10 149Z',linen)+path('M51 18V130M93 33V148','none',brass)+path('M21 105Q51 45 77 99T123 48','none','#459399',7)+path('M54 48L82 76M82 48L54 76','none',red,8),-9)
const circlet=art(path('M20 119L6 42L44 75L72 26L100 75L138 42L123 119Z',brass)+path('M20 116H124V134H20Z',leather)+path('M72 56L89 87L72 111L55 87Z',mint)+glint(72,84))
const kit=art(path('M49 42V22H95V42Z',ink)+path('M14 42H130V140H14Z',red)+path('M26 44H36V139H26ZM108 44H118V139H108Z',leather)+flat('M64 62H80V81H99V98H80V118H64V98H45V81H64Z',cream))
const barrel=art(path('M27 22Q5 84 27 145Q72 160 117 145Q139 84 117 22Z',leather)+path('M50 27Q40 80 50 148M94 27Q104 80 94 148')+path('M22 43H122L125 57H19ZM19 110H125L122 124H22Z',iron)+path('M27 22Q72 1 117 22Q72 41 27 22Z','#663729'))
const candle=art(path('M46 60H98V139H46Z',linen)+path('M20 132H124L105 151H39Z',brass)+path('M73 8Q36 47 72 58Q101 54 73 8Z','#fa8546')+glint(72,38,9)+path('M48 70H64V91Q74 105 79 92V70H97','none',brass))
const parcel=art(path('M12 54L73 20L132 54V121L73 152L12 121Z',leather)+path('M12 54L73 20L132 54L73 87Z','#e6a457')+path('M41 38L104 71V135L88 143V79L26 46ZM105 38L43 71V137L57 143V79L119 46Z','#457b78')+glint(73,56))
// Catalogue families share artwork only. Keep the item and its source intact.
const disc=(x,y,r,f,s=gold)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+f+'" stroke="'+s+'" stroke-width="3"/>'
const customTag=art(
 path('M67 43C33 2 109 -3 78 43','none',gold,9)+
 path('M67 43C33 2 109 -3 78 43','none',brass,4)+
 path('M22 61L55 29H89L122 61V145Q122 151 116 151H28Q22 151 22 145Z','#237575')+
 path('M31 65L59 38H85L113 65V142H31Z','#efbb72')+
 flat('M33 66L59 40H84L111 66V79L33 125Z',cream)+
 disc(72,50,10,ink)+path('M72 48V28','none',gold,6)+
 path('M46 77H95M46 91H78M46 105H63','none','#99502e',6)+
 path('M80 116L72 154L87 145L97 158L105 117Z','#902e46')+
 disc(92,117,24,red)+glint(92,117,16),17)

const orbArt=art(disc(72,70,52,'#50548d')+disc(72,70,39,'#746bc1','none')+path('M38 60Q47 31 76 32','none',cream,6)+glint(87,74,20)+glint(52,88,7)+path('M37 108Q72 123 107 108L96 128L112 143H32L48 128Z',brass)+path('M48 128H96'))
const compassArt=art(disc(72,19,12,ink)+disc(72,89,58,brass)+disc(72,89,49,ink)+path('M72 43V135M26 89H118M40 57L104 121M40 121L104 57','none',iron,2)+path('M94 48L84 99L50 130L60 79Z',cream)+path('M94 48L84 99L60 79Z',red)+disc(72,89,6,brass))
const lookingGlass=art(path('M64 93H80V145Q72 157 64 145Z',brass)+disc(72,61,45,plum)+disc(72,61,37,blue)+flat('M40 71L83 28L95 34L47 82Z M55 89L103 41L106 49L63 93Z','#bdf4ef')+glint(97,70),22)
const charms=art(path('M26 20L59 59H85L118 20M41 20L72 60L103 20','none',brass,6)+disc(72,97,51,brass)+disc(72,97,42,plum)+path('M72 60L83 86L107 97L83 107L72 133L61 107L37 97L61 86Z',gold)+path('M72 81L82 97L72 112L62 97Z',mint))
const beltArt=art(path('M10 58Q72 17 134 58V110Q76 144 10 110Z',leather)+path('M10 58Q72 94 134 58V110Q76 144 10 110Z','#703627')+path('M40 66H104V127H40Z',brass)+path('M51 77H93V116H51Z',ink)+path('M74 97H103','none',cream,6)+disc(23,89,4,gold)+disc(120,89,4,gold),-14)
const gloveArt=art(path('M40 125L17 77Q17 62 31 71L43 85V32Q51 19 59 32V65V19Q68 8 76 19V65V27Q85 16 93 27V70V40Q103 31 110 41V90L97 125Z',leather)+path('M39 70L109 67L95 111H54Z',iron)+path('M33 112H106L114 146H25Z',plum)+glint(74,89,14)+disc(70,129,7,mint),15)
const toolArt=art(path('M47 63V35H97V63','none',gold,10)+path('M13 60H131V136H13Z',leather)+path('M8 50H136V85H8Z',blue)+path('M24 50H40V128H24Z M104 50H120V128H104Z',brass)+path('M57 76H87V103H57Z',ink)+glint(72,89,9)+path('M14 119H130'))
const inkArt=art(path('M53 101Q44 23 131 12L121 53L104 58L114 65Q97 93 53 101Z',mint)+path('M32 124L111 34','none',cream,5)+path('M29 90H67V104L82 116V148H14V116L29 104Z','#484782')+path('M24 86H72V99H24Z',brass)+glint(41,125,12))
const lyre=art(path('M36 45V108M54 45V121M72 45V125M90 45V121M108 45V108M28 44H116','none',linen,4)+path('M22 18Q3 23 16 64Q-1 115 48 132L36 148H108L96 132Q145 115 128 64Q142 23 122 18L100 24Q128 47 108 65Q124 113 72 115Q20 113 36 65Q16 47 44 24Z',brass)+disc(72,131,9,mint))
const hornArt=art(path('M18 45Q11 134 94 128Q132 124 125 55L66 78Q96 117 48 96Q31 86 30 45Z',brass)+path('M56 77L124 40L134 58L66 94Z',linen)+path('M12 38H36V51H12Z',gold)+path('M45 95L32 113M60 102L53 123M78 102L76 128','none',mint,6),-14)
const drumArt=art(path('M18 45H126V121Q72 155 18 121Z',red)+path('M18 60L37 127L54 70L72 133L92 70L108 127L126 60',plum)+path('M18 44C18 11 126 11 126 44S18 77 18 44Z',linen)+path('M17 115Q72 143 127 115','none',gold,6),12)
const cardsArt=art(path('M13 42L79 15L124 115L56 143Z',red)+path('M45 33L126 45L110 151L29 139Z',ink)+path('M53 43L115 53L101 140L40 131Z',plum)+glint(78,91,25)+disc(61,55,4,gold)+disc(94,128,4,gold))
const dieArt=art(path('M19 55L73 20L125 55V117L72 147L19 117Z',plum)+path('M19 55L72 86L125 55L73 20Z',red)+path('M72 86V147'),16).replace('</g>',disc(72,53,9,cream)+disc(35,81,6,cream)+disc(56,117,6,cream)+disc(88,116,6,cream)+disc(100,99,6,cream)+disc(113,82,6,cream)+'</g>')
const potArt=art(path('M33 71Q-3 52 11 94L31 103M111 71Q147 52 133 94L113 103','none',gold,6)+path('M31 61Q-4 119 38 134L33 149H53L58 137H86L91 149H111L106 134Q148 119 113 61Z',ink)+path('M21 62C21 39 123 39 123 62S21 85 21 62Z',mint)+disc(46,36,9,mint)+disc(87,23,12,mint)+glint(73,106,17))
const mugArt=art(path('M91 63H130V103L91 123Z',brass)+path('M97 75H118V96L97 105Z',ink)+path('M18 47H101V140H18Z',leather)+path('M38 53V131M60 53V131M82 53V131','none',brass,6)+path('M16 65H103V76H16Z M16 118H103V129H16Z',iron)+path('M19 53Q3 37 24 30Q38 6 61 27Q87 8 95 33Q118 43 98 55H65V84Q55 98 48 84V53Z',cream),-9)
const bellArt=art(disc(72,28,12,brass)+disc(72,130,15,brass)+path('M16 123Q37 105 34 74Q34 36 72 36Q110 36 110 74Q107 105 128 123Z',brass)+path('M23 113H121L130 126H14Z',gold)+path('M50 90Q47 61 63 54','none',linen,7),13)
const flaskArt=art(path('M52 22H92V62Q145 116 100 145H44Q-1 116 52 62Z',ink)+path('M32 94Q53 78 75 93T111 94Q122 121 97 139H47Q24 122 32 94Z','#77bf54')+path('M46 28H98V44H46Z',brass)+disc(72,110,9,cream)+glint(78,73,10),14)
const quiverArt=art(path('M41 96V17L28 31V48L41 36M69 96V10L56 24V41L69 29M97 96V20L84 34V51L97 39',mint)+path('M32 63H112L99 150H45Z',leather)+path('M27 56H117V75H27Z M42 133H102V150H42Z',brass)+glint(72,102,17),17)
const netArt=art(path('M21 25H123V143H21Z','#366562')+path('M21 25L123 143M21 84L72 143M72 25L123 84M21 143L123 25M21 84L72 25M72 143L123 84')+disc(21,143,8,iron)+disc(123,143,8,iron),8)
const boatArt=art(path('M68 17V121M15 120H133L107 145H34Z',leather)+path('M61 32L11 109H61Z',linen)+path('M74 27Q121 55 131 109H74Z',red)+glint(94,84,15)+path('M24 151H120','none',mint,5))
const cartArt=art(path('M21 71V43Q21 16 49 16H95Q124 16 124 43V78Z',linen)+path('M41 68V49Q41 31 56 31T71 49V68Z',leather)+path('M13 68H131L119 117H25Z',brass)+path('M18 84H126')+disc(40,125,21,ink)+disc(104,125,21,ink)+disc(40,125,7,brass)+disc(104,125,7,brass))
const pawArt=art(disc(24,74,16,brass)+disc(54,44,17,brass)+disc(92,44,17,brass)+disc(122,74,16,brass)+path('M24 122Q72 33 120 122Q132 160 72 137Q12 160 24 122Z',leather)+glint(72,111,14))
const eyeArt=art(path('M8 83Q72 3 136 83Q72 163 8 83Z',plum)+disc(72,83,31,mint)+path('M72 54Q94 83 72 112Q50 83 72 54Z',ink)+path('M72 13V30M72 136V153M30 25L39 40M114 25L105 40M30 141L39 126M114 141L105 126','none',gold,5)+glint(87,71,9))
const targetArt=art(disc(72,84,59,leather)+disc(72,84,49,red)+disc(72,84,37,linen)+disc(72,84,25,red)+disc(72,84,12,cream))
const dustArt=art(path('M46 20H98L87 56Q147 116 102 144H42Q-3 116 57 56Z',plum)+path('M41 52H103V64H41Z',brass)+glint(63,104,17)+glint(89,88,9)+glint(90,119,6),-10)
// Distinct silhouettes for common gear. Variants inherit the base design.
const strings=(count,x,y,step,length)=>Array.from({length:count},(_,i)=>path('M'+(x+i*step)+' '+y+'v'+length,'none',cream,2)).join('')
const pegs=path('M53 15H91M53 26H91','none',gold,5)+path('M60 9H84L80 37H64Z',leather)
const luteArt=art(path('M72 50C42 50 -7 146 72 153C151 146 102 50 72 50Z',leather)+path('M72 57C47 57 5 140 72 144C139 140 97 57 72 57Z','#da8544')+disc(72,100,16,ink)+path('M62 31H82V79H62Z',leather)+pegs+strings(3,67,36,5,91)+path('M52 127H92','none',ink,6),31)
const violArt=art(path('M72 51Q29 47 44 81Q57 99 38 108C-3 168 145 168 106 108Q87 99 100 81Q115 47 72 51Z','#bd5936')+path('M62 27H82V100H62Z M57 123H87L78 148H66Z',ink)+pegs+strings(3,67,33,5,92)+path('M46 124L56 105M98 124L88 105','none',plum,5)+path('M114 15L129 141','none',cream,5),22)
const dulcimerArt=art(path('M35 35H109L138 128H6Z',leather)+path('M43 44H101L124 116H20Z',brass)+disc(72,82,18,plum)+strings(7,47,44,8,71)+path('M23 140L82 75M121 140L62 75','none',linen,6)+disc(82,75,8,mint)+disc(62,75,8,mint),-9)
const fluteArt=art(path('M61 7H83V161H61Z',blue)+path('M59 20H85V36H59Z M59 135H85V147H59Z',brass)+[51,69,87,105,123].map(y=>disc(72,y,5,ink)).join(''),45)
const panArt=art([0,1,2,3,4,5].map(i=>'<g transform="translate('+(16+i*19)+' 0)">'+path('M0 29H16V'+(148-i*13)+'H0Z',i%2?brass:'#e4a256')+disc(8,29,8,ink)+'</g>').join('')+path('M12 48H132V68H12Z',plum)+path('M16 51L35 65L53 51L72 65L91 51L110 65L128 51'),12)
const shawmArt=art(path('M67 6H77L87 112L107 144H37L57 112Z',leather)+path('M36 138H108V149H36Z M54 105H90V117H54Z M60 26H84V36H60Z',brass)+[52,71,90].map(y=>disc(72,y,5,ink)).join(''),35)
const pipesArt=art(path('M42 94L23 31M65 94L52 15M86 83L84 26M89 94L125 47','none',gold,12)+path('M42 94L23 31M65 94L52 15M86 83L84 26M89 94L125 47','none',leather,7)+path('M9 24L30 17L32 39L21 43Z M38 9L62 5L60 30L48 32Z M73 15H95L90 36H78Z M92 94L120 145L136 135L103 89Z',brass)+path('M111 85Q90 72 85 118C70 171 -7 121 19 86Q35 63 76 75Q95 56 111 85Z',red)+path('M21 95L78 122M29 82L87 108M45 75L25 114M73 79L45 134','none',plum,6)+glint(57,101,12))
const hilt=path('M64 106H80V151H64Z',plum)+path('M64 118L80 125M64 131L80 138')+disc(72,151,9,mint)
const daggerArt=art(hilt+path('M72 13L94 77L85 108H59L50 77Z',blue)+flat('M72 20V104H61L53 77Z',cream)+path('M32 92L72 105L112 92L101 115H43Z',brass)+disc(72,105,9,red),37)
const greatArt=art(hilt+path('M72 5L97 31V102H47V31Z',iron)+path('M72 5L83 35V100H61V35Z','#b9ebed')+path('M22 83L72 99L122 83L110 109H34Z',brass)+path('M72 78L88 101L72 121L56 101Z',plum)+glint(72,101,10),32)
// A narrow diamond-section blade, swept knuckle bow and fluted cup.
const rapierArt=art(
 path('M72 -9L76.5 96L72 111L67.5 96Z','#5992b7',gold,2)+
 flat('M72 -2V105L68 96Z','#f1faff')+
 '<g transform="translate(10.8 0) scale(.85 1)">'+path('M66 109H78V158H66Z','#343759')+
 path('M66 130L78 124M66 142L78 136M66 154L78 148')+
 path('M70 157C31 154 40 116 57 109','none',gold,7)+
 path('M70 157C31 154 40 116 57 109','none',brass,2.5)+
 path('M45 102Q72 94 99 102Q97 122 72 125Q47 122 45 102Z','#226e83')+
 flat('M48 103L67 101L72 122Q56 119 48 103Z','#77c9bf')+
 path('M55 104Q60 117 72 124Q84 117 89 104')+
 path('M33 87C33 105 57 95 72 98S111 92 111 110','none',gold,5)+
 disc(33,87,4,brass)+disc(111,110,4,brass)+
 path('M72 86L82 99L72 112L62 99Z',brass)+glint(72,99,7)+disc(72,158,8,'#209d99')+'</g>',42)
// The cutting edge sweeps up to the tip. A hooked grip balances the curve.
const curvedArt=art(
 path('M33 101Q112 65 120 7Q137 86 51 122Z','#5181a1')+
 flat('M49 118Q118 79 120 12Q136 85 51 120Z','#ecfaf3')+
 flat('M40 103Q107 74 118 23Q105 79 47 113Z','#99d2dc')+
 path('M39 103L51 117L20 140L12 129Z','#703446')+
 path('M29 112L39 125M20 120L30 133')+
 path('M15 122L28 139Q12 148 21 157Q1 151 7 132Z',brass)+
 path('M26 76L40 101L58 118L79 124Q64 137 42 119L27 103Q18 91 26 76Z',brass)+
 flat('M26 83L42 105L69 125L50 119L28 99Z',gold)+
 path('M43 94L60 106L48 122L31 110Z',red)+glint(46,108,8))
const forkArt=art(handle+path('M65 77V70Q22 69 24 24L15 32L26 8L42 32L34 25Q34 55 64 56V23L54 31L72 3L90 31L80 23V56Q110 55 110 25L102 32L118 8L129 32L120 24Q122 69 79 70V77Z',blue)+disc(72,63,10,mint),32)
const staffArt=art(handle+path('M63 70Q12 37 62 8Q33 42 73 51Q105 35 92 10Q130 42 79 70Z',brass)+disc(74,28,16,plum)+glint(74,28,11)+path('M60 67H84V80H60Z',mint),25)
const clubArt=art(path('M64 152L58 98L40 52L48 17L80 7L106 33L85 93L80 152Z',leather)+path('M58 28L74 83L86 27M66 119L79 112M66 134L79 127','none',brass,6)+path('M47 59H97L92 77H54Z M62 141H82V154H62Z',iron)+disc(72,68,5,gold),32)
const crescentArt=art(handle+path('M63 85C-29 21 97 -39 124 71C73 6 35 70 83 69L84 86Z',blue)+path('M29 36Q61 -13 107 36Q62 6 29 36Z',cream)+path('M57 79H87V93H57Z',brass),27)
const starHead=path('M72 5L81 24L103 16L98 39L117 52L96 60L98 82L72 73L49 83L49 61L28 54L45 38L40 16L62 24Z',iron)+disc(72,47,20,ink)+glint(72,47,15)
const chainArt=art(path('M22 136L65 32','none',gold,17)+path('M22 136L65 32','none',leather,11)+disc(66,30,10,mint)+path('M74 25Q127 -4 105 70','none',gold,5)+'<g transform="translate(47 47) scale(.78)">'+starHead+'</g>',14)
const lashArt=art(path('M53 145C-36 64 65 -21 114 51C155 113 65 149 41 96C18 38 106 23 103 81Q100 114 69 91','none',gold,12)+path('M53 145C-36 64 65 -21 114 51C155 113 65 149 41 96C18 38 106 23 103 81Q100 114 69 91','none',leather,7)+path('M35 132L103 99L112 119L45 153Z',plum)+path('M45 129L55 147M91 106L100 123'))
const crossArt=art(path('M66 12H78L86 146L60 158Z',leather)+path('M8 86L72 105L136 86','none',cream,3)+path('M8 86Q72 -6 136 86Q72 24 8 86Z',iron)+path('M72 6L87 31H77V90H67V31H57Z',mint)+disc(72,104,10,brass),33)
const hatchetArt=art(handle+path('M48 21Q84 34 114 5Q141 41 117 83Q95 55 48 60Z',iron)+path('M114 5Q141 41 117 83L102 69Q121 34 102 17Z',cream)+disc(70,41,9,brass),28)
const harpArt=art(path('M24 33L63 133L121 39Z','#37596a')+Array.from({length:7},(_,i)=>path('M'+(37+i*11)+' 35v'+(27+Math.min(i,6-i)*20),'none',cream,3)).join('')+path('M17 19Q40 45 74 20T130 33L75 143H52Z M34 43L65 126L113 42Q98 27 77 40T34 43Z',brass).replace('<path ','<path fill-rule="evenodd" ')+path('M41 148L56 132H80L94 148Z',brass)+disc(23,28,11,mint)+disc(121,36,10,mint),-9)
const mandolinArt=art(disc(72,106,47,leather)+disc(72,106,38,'#c97748')+disc(72,99,16,ink)+path('M61 30H83V88H61Z',plum)+pegs+strings(4,66,32,4,99)+path('M50 131H94','none',ink,6),35)
// Small magical objects have no pedestal. A single large symbol distinguishes their effects.
const curiosArt=(()=>{
 const sea='#147687',aqua='#78ebef',sky='#499cda',amethyst='#7951c2',violet='#503072',honey='#ffbd44';
 const stroke=(d,c,w=5)=>path(d,'none',c,w);
 const glass=(body,light,mark)=>art(
  disc(72,84,59,body)+disc(72,84,51,light,'none')+
  flat('M23 73Q70 118 118 59A51 51 0 0 1 23 73Z',body)+
  stroke('M34 66Q43 43 65 42',cream,7)+stroke('M88 128Q104 123 113 106',light,6)+mark+glint(112,40,11));
 const drop=path('M72 48C63 68 46 80 46 96A26 26 0 0 0 98 96C98 80 81 68 72 48Z',aqua,cream,4)+
  flat('M53 96Q71 106 92 87Q99 113 72 116Q54 115 53 96Z',sky)+stroke('M60 88L66 78',cream,6);
 const wheat=stroke('M72 116V76',cream,5)+flat('M72 78Q52 63 72 45Q92 63 72 78Z',cream)+
  [71,92].map(y=>flat('M70 '+y+'m0 22q-24 0 -26 -23q23 1 26 23M74 '+y+'m0 22q24 0 26 -23q-23 1 -26 23',cream)).join('');
 const force=disc(72,84,32,ink,amethyst)+path('M72 39L81 69L104 60L89 80L116 91L84 94L72 129L62 96L32 103L54 83L42 63L65 70Z',amethyst,cream,3)+glint(72,84,21);
 const pearl=(dark,shine)=>glass(dark,shine,flat('M34 75Q69 86 107 53Q98 100 45 105Z',shine)+glint(51,68,14));
 const snow=Array.from({length:6},(_,i)=>'<g transform="rotate('+i*60+' 72 84)">'+stroke('M72 84V46M60 55L72 66L84 55',cream,5)+'</g>').join('');
 const strand=art(stroke('M18 29Q72 190 126 29',gold,5)+
  [[18,34],[27,62],[44,86],[72,99],[100,86],[117,62],[126,34]].map(([x,y],i)=>disc(x,y,13,[sea,red,amethyst,brass][Math.min(i,6-i)])+glint(x-2,y-2,6)).join('')+
  path('M72 106L94 130L72 155L50 130Z',sea)+glint(72,130,14));
 const bearings=art([[47,51],[92,43],[116,89],[38,112],[84,127],[71,84]].map(([x,y])=>disc(x,y,21,ink)+disc(x-3,y-4,15,iron,'none')+glint(x-7,y-7,7)).join(''));
 const board=art(path('M9 40H135V142H9Z',leather)+path('M9 32H135V130H9Z',sea)+
  Array.from({length:16},(_,i)=>(i+Math.floor(i/4))%2?'':flat('M'+(15+i%4*29)+' '+(37+Math.floor(i/4)*22)+'h29v22h-29Z',mint)).join('')+
  path('M36 112L48 99L52 65L42 54H79L68 65L73 99L84 112Z',brass)+disc(60,41,17,honey)+
  path('M80 116L90 101V83H109V101L119 116Z',honey)+disc(100,75,12,brass)+glint(54,35,9),-6);
 const eye=path('M30 85Q72 34 114 85Q72 135 30 85Z',linen)+disc(72,85,22,sea)+disc(72,85,11,ink)+glint(64,77,8);
 const dragonEye=glass('#6b2242',red,path('M38 82Q72 31 106 82Q72 130 38 82Z',honey)+flat('M72 51L82 83L72 114L62 83Z',ink));
 const voidArt=glass('#100d20',violet,disc(72,84,37,'#0e0b1b',amethyst)+stroke('M13 100Q72 150 130 67',gold,5));
 const collection=new Map([
  ['bead of force',glass('#111023','#383758',force)],
  ['bead of nourishment',glass('#a84f2a',honey,wheat)],
  ['bead of refreshment',glass('#194c93',sea,drop)],
  ['necklace of prayer beads',strand],['pearl',pearl('#b17782','#fff1db')],['black pearl',pearl('#141123','#474264')],
  ['pearl of power',glass(amethyst,'#d0acff',path('M86 42L42 91H67L56 127L104 70H81Z',cream))],
  ["traveler's pearl",glass(sea,mint,path('M72 48L83 74L111 84L83 93L72 120L61 94L33 84L61 74Z',sea)+glint(72,84,14))],
  ['ball bearing',bearings],['ball bearings',bearings],['jade game board with gold playing pieces',board],
  ['blizzard sphere',glass(sea,sky,snow)],['orb of direction',glass(sea,aqua,path('M95 45L85 92L49 123L58 77Z',red)+flat('M85 92L49 123L58 77Z',cream)+disc(72,84,8,ink))],
  ['orb of time',glass(plum,red,disc(72,84,35,linen)+stroke('M72 60V84L91 96',leather,7)+disc(72,84,6,brass))],
  ['orb of divination detection',glass(sea,mint,eye)],['orb of sorcery',glass(violet,amethyst,stroke('M23 85Q74 139 102 66Q116 43 123 88',mint,10)+glint(69,72,15))],
  ['orb of dragonkind',dragonEye],['dragon orb',dragonEye],['orb of damara',dragonEye],['sphere of annihilation',voidArt],
  ['guardian spheres',art(disc(72,84,34,sea)+disc(72,84,20,mint)+[0,120,240].map(a=>'<g transform="rotate('+a+' 72 84)">'+disc(72,32,20,sea)+glint(72,32,11)+'</g>').join(''))]
 ]);
 // Match full names so the jade game board keeps its own artwork.
 const stones=[
  ['alexandrite|emerald|chrysoprase|malachite','#0d644e','#29bc79','#a5ffb9'],
  ['aquamarine|turquoise|zircon|jade','#14766e','#54cfae','#ccffde'],
  ['chrysoberyl|peridot|moss agate','#476c28','#96c541','#eefca1'],
  ['amethyst|tourmaline','#593583','#a67de3','#ead4ff'],
  ['blue quartz|moonstone|diamond|opal|chalcedony|quartz','#6997b9','#c6edef','#ffffff'],
  ['azurite|blue sapphire|blue spinel|star sapphire|lapis lazuli','#242b69','#3567d6','#8dd6ff'],
  ['garnet|ruby|star ruby|spinel|fire opal','#781d3a','#db394f','#ff9692'],
  ['amber|topaz|citrine|yellow sapphire','#a14d1e','#f1a32e','#fff396'],
  ['jacinth|carnelian|sardonyx','#aa301e','#f77631','#ffce79'],
  ['jet|black sapphire|obsidian|black opal|onyx|hematite|bloodstone','#19162b','#393550','#978ac2'],
  ['jasper|banded agate|eye agate|tiger eye','#603329','#ae6645','#ffcb78'],
  ['star rose quartz|rhodochrosite','#a54469','#ef8daf','#ffdbdb']
 ];
 for(const [names,shade,mid,shine]of stones){
  for(const name of names.split('|')){
   const sparkle=name.startsWith('star ')?glint(72,78,27):glint(45,48,12);
   const oval=/jade|agate|jasper|moonstone|malachite|eye|opal|onyx|amber/.test(name);
   collection.set(name,oval?art(path('M72 15C144 15 144 153 72 153C0 153 0 15 72 15Z',shade)+
    flat('M72 23C127 23 114 135 50 123C20 105 20 23 72 23Z',mid)+stroke('M38 79Q40 44 69 37',shine,10)+
    stroke('M74 135Q106 124 108 89',mid,5)+sparkle,23):
    art(path('M9 67L38 25H106L135 67L72 145Z',shade)+flat('M13 66L40 28H104L131 66Z',mid)+
     flat('M40 28L53 66L72 139L89 66L104 28Z',shine)+flat('M53 66L72 28L90 66L72 135Z',mid)+
     path('M10 67H134M38 26L53 67L72 143L90 67L106 26','none',gold,2)+sparkle));
  }
 }
 return collection;
})();
// Inventory art for named game items. Use the catalogue label before the broad native icon key.
const gunslingerArt=(()=>{
 const teal='#20777a', steel='#526884', ruby='#ae3644', ice='#97ebfa', amber='#f6a840', purple='#8052b4', pine='#377550';
 const trim=(d,c=cream,w=4)=>path(d,'none',c,w);
 const badge=(x,y,c,r=14)=>disc(x,y,r,c)+glint(x,y,r*.72);
 const painted=(v,a)=>art('<g transform="translate(72 84) scale(.94)">'+v+'</g>',a);
 const small=(color,crest,detail='',length=63)=>painted(
  path('M-43 -30H'+length+'V-5H1Q-20 -6 -18 11Q-19 26 -9 40L-38 55Q-61 29 -46 4Q-67 -15 -43 -30Z',leather)+
  flat('M-40 1Q-28 7 -36 21L-25 46L-36 49Q-53 26 -40 1Z',brass)+
  path('M-33 -36L-15 -28L-3 -35H'+length+'V-12H-10L-36 1L-53 -13Z',color)+
  trim('M-1 -28H'+(length-6),linen,4)+path('M'+(length-11)+' -39h14v33h-14Z',brass)+
  path('M-43 45L-14 30L-7 44L-34 59Z',brass)+disc(-21,44,7,crest)+badge(-29,-13,crest,16)+detail,-32);
 const long=(color,crest,detail='',a=-48)=>painted(
  path('M-89 -3Q-52 4 -41 -17H75V4H-15Q-23 25 -41 12Q-57 9 -79 32Z',leather)+
  flat('M-81 4L-44 -6L-72 17L-78 20Z',brass)+path('M-88 -3L-78 -4L-70 26L-81 32Z',brass)+
  path('M-49 -20L-29 -15L-14 -21H80V-3H22L9 6H-36Z',color)+trim('M-4 -14H65',cream,3)+
  path('M65 -24H80V1H65Z',brass)+badge(-23,-6,crest)+detail,a);
 const wings=path('M-8 -13L11 -34L7 -21L26 -25L11 -8L0 -3Z',mint);
 const flame=path('M-11 -18L0 -42L6 -27L32 -39L22 -24L46 -28L32 -8L11 -2Z',ruby)+flat('M-4 -14L6 -21L6 -14L26 -19L12 -8Z',amber);
 const moon=flat('M-7 -30C-24 -19 -15 6 6 -5C-10 -5 -13 -18 -7 -30Z',cream);
 const wheel=disc(-14,-15,22,brass)+disc(-14,-15,16,ink)+
  Array.from({length:6},(_,i)=>'<g transform="rotate('+60*i+' -14 -15)">'+disc(-14,-26,3,amber,'none')+'</g>').join('')+glint(-14,-15,7);
 const flash=path('M13 -43L-12 -12L4 -14L-1 10L25 -24L10 -22Z',ice);
 const broad=path('M4 -17L50 -34L56 9L4 -2Z',brass)+path('M43 -34L58 -40L65 15L50 12Z',teal)+trim('M18 -14L40 -22',cream,5);
 const twin=path('M-8 -4H65V10H-8Z',steel)+trim('M-5 2H62',ice,3);
 const stars=glint(8,-12,12)+glint(40,-12,8)+glint(28,-35,8);
 const band=path('M9 -24H33L27 6H3Z',plum)+trim('M10 0L17 -19M20 0L27 -19',gold,3);
 const crystal=path('M-8 -26L30 -40L61 -21L33 -4L-8 -10Z',purple)+path('M-2 -19L31 -33L52 -21L28 -12Z',mint)+glint(31,-21,13);
 const pistol=small(steel,mint),musket=long(steel,ruby,trim('M29 -21V3M39 -21V3',gold,5));
 const blunderbuss=long(steel,teal,path('M2 -18L65 -38V11L2 -2Z',brass)+path('M50 -39L67 -44V16L50 13Z',teal)+trim('M16 -14L43 -24',cream,5),-43);
 // Fanciful inventory miniatures, with large accents that remain visible at 24px.
 const sphere=(x,y,r,body=ink,light=iron)=>'<g transform="translate('+x+' '+y+') scale('+r/50+')">'+
  disc(0,0,49,body)+flat('M-45 1A45 45 0 0 1 36 -26Q22 8 -24 21Q-42 21 -45 1Z',light)+
  trim('M-32 -12Q-27 -27 -11 -31',cream,7)+trim('M11 37Q31 32 37 10',light,5)+'</g>';
 const ball=art(sphere(72,87,59)+glint(104,45,12));
 const stack=art(sphere(71,55,33)+sphere(39,111,33)+sphere(105,111,33)+glint(95,31,11));
 const bagged=art(path('M10 68Q21 33 72 32Q123 32 134 68L116 119H28Z',leather)+
  sphere(70,39,27)+sphere(38,70,25)+sphere(104,70,25)+sphere(72,78,22)+
  path('M12 70Q72 104 132 70Q108 95 128 122L115 148Q72 161 27 148L16 122Q36 95 12 70Z',leather)+
  flat('M30 99Q72 113 114 99L108 115Q70 129 36 115Z','#cd8144')+trim('M23 87Q72 111 121 87',gold,8)+
  path('M64 97L47 134L72 123L87 143L85 99Z',teal)+badge(73,100,red,13));
 const portable=art(sphere(81,46,28,plum,purple)+sphere(32,75,19)+sphere(112,89,20)+
  path('M7 110Q71 70 137 110L122 138Q72 162 22 138Z',teal)+path('M7 110Q72 82 137 110Q72 142 7 110Z',ink)+
  sphere(69,99,23,ink,mint)+glint(37,34,12)+glint(103,135,9),-8);
 const ember=path('M36 104Q4 80 35 37L48 64Q75 41 70 6Q113 36 101 65L125 44Q142 89 103 113Z',ruby)+
  flat('M40 92Q69 87 80 44Q103 65 102 98Z',amber);
 const burning=art(ember+sphere(72,107,49,'#51243c',ruby)+path('M72 74L81 98L104 108L81 117L72 140L62 117L40 108L62 98Z',amber)+glint(72,108,14),17);
 const wagonWheel=disc(48,113,37,leather)+disc(48,113,28,ink)+
  Array.from({length:4},(_,i)=>'<g transform="rotate('+45*i+' 48 113)">'+trim('M48 86V140',brass,7)+'</g>').join('')+badge(48,113,teal,13);
 const cannon=(hull,gilded=false)=>art(
  (gilded?path('M8 22L39 37L65 7L78 42L129 28L99 81L47 97Z',amber)+glint(42,25,11):'')+
  path('M54 82L131 125L120 142L39 118Z',leather)+trim('M89 117L120 133',brass,5)+
  path('M16 65Q16 45 40 43L103 24L128 68L65 99Q28 121 16 65Z',hull)+
  flat('M23 72Q38 74 112 44L125 66L60 96Q34 107 23 72Z',gilded?brass:ink)+
  trim('M30 60L89 40',gilded?cream:blue,6)+path('M51 38L63 34L86 88L73 95Z',brass)+
  path('M86 25L107 14L137 65L116 79Z',gilded?amber:steel)+
  path('M107 14Q126 21 137 65Q110 52 107 14Z',ink)+wagonWheel+
  (gilded?path('M48 80L57 103L80 113L57 122L48 148L39 122L17 113L39 103Z',amber)+glint(48,113,13):glint(104,39,10)));
 const arc=(color,light,detail)=>painted(
  path('M-69 -25L-36 -40L35 -32L68 -17V17L37 29H-27L-48 48H-69L-56 11Z',ink)+
  path('M-67 -26L-42 -42L20 -33L39 -16L-19 -11L-53 8Z',color)+
  path('M-12 8L32 8L49 22L18 36H-34Z',color)+
  path('M21 -9L57 -24L74 0L54 20L21 10Z',light)+
  path('M34 -33H68L60 -16H24ZM29 18L59 13L65 28L39 39Z',steel)+
  trim('M-49 -25L-23 -30M-22 18H12',light,5)+detail,-40);
 const blitz=arc(ruby,amber,path('M10 -45L-47 0L-19 -2L-38 37L20 -12L-8 -10Z',amber)+glint(-15,-6,11));
 const ion=arc(teal,mint,disc(-19,-5,29,steel)+disc(-19,-5,22,ink)+disc(-19,-5,15,mint)+glint(-19,-5,13)+glint(50,-1,10));
 const grinning=path('M-2 -20L63 -39V14L-2 -3Z',plum)+path('M54 -42H69V18H54Z',brass)+
  flat('M7 -15L20 -19L19 -11ZM29 -20L44 -25L37 -14ZM14 -6Q31 -3 47 -12Q42 7 14 -6Z',cream);
 const spirit=painted(path('M-49 45L-54 13L-49 -13L-44 -42Q-37 -53 -31 -39L-28 -23L32 -24Q48 -15 34 -7L-3 -3L0 13L-9 33L-23 44Z',purple)+
  path('M-49 28L-19 39L-24 54L-56 43Z',plum)+badge(-28,7,mint)+glint(56,-18,14)+glint(34,-46,8),-24);
 const hook=path('M24 -26L57 -26L48 -43L68 -24L47 3L53 -16H24Z',teal)+disc(15,-15,21,leather)+
  trim('M5 -18C6 -35 37 -19 22 -6C11 3 -2 -7 1 -20',linen,4);
 const sun=path('M-36 -6L-45 -32L-22 -23L-17 -45L-4 -24L20 -39L10 -12L20 5L-8 0L-15 17Z',amber)+badge(-15,-13,ruby,16);
 const eclipse=disc(9,-17,26,purple)+disc(9,-17,16,ink)+glint(19,-31,10);
 const swarm=Array.from({length:3},(_,i)=>disc(i*18,-15-i%2*16,11,pine)+glint(i*18,-15-i%2*16,7)).join('');
 const stripes=path('M-8 -23H46L38 8H-14Z',steel)+trim('M3 -16L-1 1M18 -16L14 1M33 -16L29 1',ice,5);
 const hand=path('M-9 -47L50 -43L68 -22L51 2L-9 -1L-19 -18Z',plum)+
  path('M41 -46L54 -45L69 -22L54 5L40 5L54 -21Z',brass)+trim('M-3 -36L32 -32',linen,5)+badge(10,-18,red,14);
 const astral=path('M-7 -33L48 -40L69 -24L48 -4L-7 -8Z',teal)+
  path('M-7 -22L37 -35L64 -24L37 -11Z',ice)+glint(32,-24,15);
 const mini=path('M-41 -33L-22 -46L-14 -24L10 -28L-13 -5Z',plum)+glint(-22,-25,11);
 const runeArc=arc(purple,ice,flash+stars);
 return new Map([
  ['handgun',small(steel,ruby,mini,49)],['magnum',small(ink,amber,wheel+glint(42,-23,9))],
  ['parlor gun',small(plum,teal,mini,25)],['flare gun',small(ruby,amber,sun,40)],
  ['antimatter pistol',small(plum,ice,eclipse)],['swarm pistol',small(pine,amber,swarm)],
  ['dueling laser',small(purple,red,astral)],['phaser',small(teal,ice,stars,42)],
  ['rec gun',small(ink,mint,flash,41)],['standard carbine',long(steel,amber,stripes)],
  ['antimatter carbine',long(teal,mint,eclipse+stars)],['concussion rifle',long(steel,ice,flash+band)],
  ['assault rifle',long(pine,amber,stripes+band)],['sniper rifle',long(ink,mint,disc(-14,-24,19,teal)+glint(-14,-24,15))],
  ['repeater',long(leather,ice,wheel)],['gatling gun',long(ink,red,stripes+twin+wheel)],
  ['submachine gun',small(steel,amber,stripes,47)],['double barrel shotgun',long(ink,red,twin+trim('M12 -18L12 7M24 -18L24 7',brass,7))],
  ['pump shotgun',long(leather,teal,twin+path('M-7 -6H41V16H-7Z',brass)+trim('M4 0V11M16 0V11M28 0V11',leather,4))],
  ['plasma launcher',runeArc],
  ['finger guns',spirit],['grappling gun',small(teal,amber,hook,29)],['blunderbuss of the grinning sinner',long(plum,red,grinning,-42)],
  ['pistol',pistol],['musket',musket],['palm pistol',small(teal,red,moon,30)],
  ['pistol sidearm',small(pine,amber,wings,49)],['pistol hand cannon',small(plum,amber,hand,48)],
  ['revolver',small(steel,plum,wheel)],['flintlock',small(brass,teal,wings)],
  ['blackpowder pistol',small(ink,ruby,band)],['dragon pistol',small(ruby,amber,flame)],
  ['semiautomatic pistol',small(ink,steel,path('M-5 -37H51V-8H5Z',steel)+trim('M7 -30L12 -16M19 -30L24 -16M31 -30L36 -16',ink,5))],
  ['pepperbox',small(plum,mint,path('M-9 -44H48V-3H-9Z',brass)+trim('M-4 -32H42M-4 -17H42',ink,7)+badge(-6,-23,plum,12),46)],
  ['blunderbuss',blunderbuss],['blunderbuss hand',small(teal,ice,broad,23)],
  ['thunderbuss',small(steel,ice,broad+flash,25)],
  ['hand mortar',small(ink,amber,path('M-6 -50H36V-2H-6Z',steel)+path('M24 -55H44V4H24Z',brass)+glint(8,-26,13),25)],
  ['rifle',long(teal,amber,wings)],['rifle repeating',long(steel,mint,band+twin)],
  ['dragon rifle',long(ruby,amber,flame)],['blackpowder rifle',long(ink,red,band)],
  ['hunting rifle',long(pine,mint,path('M-26 -22L0 -40L19 -32L-8 -19Z',mint)+trim('M32 -18L23 1M46 -18L37 1',gold,4))],
  ['automatic rifle',long(ink,amber,path('M-9 -22H44V6H19L24 31L3 35L-9 5Z',steel)+trim('M6 -14H34M5 0L13 25',gold,4))],
  ['bad news',long(plum,ruby,path('M-39 -24H19V-40H-39Z',ink)+path('M12 -45H24V-18H12Z',brass)+glint(-17,-32,10))],
  ['shotgun',long(steel,brass,twin)],['shotgun repeating',long(ruby,amber,twin+band)],
  ['shotgun sawed off',small(steel,ruby,path('M-3 -43H37V-4H-3Z',ink)+trim('M3 -32H32M3 -15H32',gold,5),35)],
  ['laser pistol',small(teal,ice,crystal)],['laser rifle',long(purple,ice,crystal)],
  ['antimatter rifle',long(ink,purple,disc(20,-12,26,purple)+disc(20,-12,15,ink)+stars)],
  ['cannon',cannon(steel)],['sanctified cannon',cannon(linen,true)],['blitz cannon',blitz],['ion cannon',ion],
  ['cannonball',ball],['cannonballs',stack],['explosive cannonball',burning],
  ['portable cannonballs',portable],['bag of cannonballs',bagged],['firearm',pistol]
 ]);
})();
function gunslingerPicture(value){
 const label=value.replace(/,/g,'').replace(/\s+/g,' ');
 const name=label.replace(/ \((?:\+?\d+|wooden bullets|rare|very rare|legendary)\)$/,'');
 return gunslingerArt.get(name);
}
const variants=[
 [/\bharp\b/,harpArt],[/\b(?:mandolin|cittern|bandore)\b/,mandolinArt],
 [/\bpan flute\b/,panArt],[/\bflute\b/,fluteArt],[/\bbagpipes?\b/,pipesArt],[/\bshawm\b/,shawmArt],
 [/\blute\b/,luteArt],[/\b(?:viol|violin|fiddle)\b/,violArt],[/\bdulcimer\b/,dulcimerArt],
 [/\bdagger\b/,daggerArt],[/\bgreatsword\b/,greatArt],[/\brapier\b/,rapierArt],[/\b(?:scimitar|sabre|saber)\b/,curvedArt],
 [/\btrident\b/,forkArt],[/\b(?:quarterstaff|staff)\b/,staffArt],[/\b(?:club|greatclub)\b/,clubArt],
 [/\bsickle\b/,crescentArt],[/\bmorningstar\b/,art(handle+starHead,31)],[/\bflail\b/,chainArt],
 [/\bwhip\b/,lashArt],[/\bcrossbow\b/,crossArt],[/\b(?:handaxe|hatchet)\b/,hatchetArt]
]
const families=[
 [/\b(?:emblem|chatelaine|rune|trophy|token|anklet|coronet|statuette|runestone)\b/,charms],
 [/\b(?:dust|powder|pigments?|fertilizer|chalk|incense|sand|fumes|spores?)\b/,dustArt],
 [/\b(?:blood|ether|ointment|tincture|tears|decanter|salve|balm)\b/,flaskArt],
 [/\b(?:blowgun|rifle|musket|pistol|revolver|shotgun)\b/,targetArt],
 [/\b(?:feed|cinnamon|flour|flask of spices)\b/,supplies],
 [/\b(?:broom|bellows|manacle|shackles|horseshoes|thimble|apparatus)\b/,toolArt],
 [/\b(?:keg|cask)\b/,barrel],
 [/\b(?:carpet|canvas|linen|rug|tapestry|mat)\b/,blanket],
 [/\b(?:satchel|purse|knapsack)\b/,bag],
 [/\b(?:bestiary|lexicon|necronomicon|demonomicon|manuscripts?|grimoire|playbill)\b/,items[5][2]],
 [/\b(?:alexandrite|azurite|bloodstone|spinel|carnelian|chalcedony|chrysoberyl|chrysoprase|citrine|hematite|jacinth|jet|moonstone|peridot|ametrine|beryl|sardonyx|tiger.s eye|turquoise|zircon|iolite|rhodochrosite|corundum|tourmaline)\b/,gem],
 [/\b(?:tattoo|eye|eyes|mask|goggles|spectacles)\b/,eyeArt],
 [/\b(?:gloves?|gauntlets?|mittens?|claws?)\b/,gloveArt],
 [/\b(?:belt|girdle|sash|harness|saddles?|collar|barding)\b/,beltArt],
 [/\b(?:tools?|supplies|kits?|shovel|crowbar|ladder|piton|tackle|trap|scale|hook|manacles|lock|ram|caltrops|stabling)\b/,toolArt],
 [/\b(?:quill|ink|paper|parchment|pen|letter|missive|sheet music)\b/,inkArt],
 [/\b(?:mirror|spyglass|magnifying glass|lens)\b/,lookingGlass],
 [/\b(?:compass|sextant|astrolabe)\b/,compassArt],
 [/\b(?:horn|flute|whistle|shawm|bagpipes?|pipes?)\b/,hornArt],
 [/\b(?:drum|drums|tambourine)\b/,drumArt],
 [/\b(?:lute|lyre|harp|instrument|viol|dulcimer|mandolin|fiddle)\b/,lyre],
 [/\b(?:deck|cards?|three dragon ante|dragonchess)\b/,cardsArt],
 [/\b(?:dice|die|cube|gaming set)\b/,dieArt],
 [/\b(?:iron pot|pot|cauldron|kettle|bowl|mortar|brazier|pan|bucket)\b/,potArt],
 [/\b(?:ale|beer|mug|stein|goblet|tankard|jug|cup|chalice|pitcher)\b/,mugArt],
 [/\b(?:bell|bells|chime|gong)\b/,bellArt],
 [/\b(?:poison|antitoxin|venom|acid|serum|perfume|alchemist.s fire|toxin)\b/,flaskArt],
 [/\b(?:bottle|liquor)\b/,flaskArt],
 [/\b(?:quiver|arrows?|bolts?|bullets?|needles?|darts?|ammunition|ammo)\b/,quiverArt],
 [/\bnet\b/,netArt],
 [/\b(?:airship|keelboat|galley|longship|rowboat|ship|warship|boat|riverboat|canoe|raft)\b/,boatArt],
 [/\b(?:carriage|cart|wagon|chariot|sled|vehicle|coach)\b/,cartArt],
 [/\b(?:camel|donkey|horse|warhorse|pony|mule|mastiff|dog|cat|goat|ox|pig|cow|elephant|mount|sheep|hound|chicken|figurine|animal)\b/,pawArt],
 [/\b(?:orb|sphere|globe|ball|beads?|marbles?|pearl|bomb|grenade|explosive|dynamite)\b/,orbArt],
 [/\b(?:bracelet|armband|bands?|bracers?|bangle|brooch|medallion|earrings?|talisman|jewelry|charms?|trinket|idol|relic|insignia|keyrune|pin|badge|docent)\b/,charms],
 [/\b(?:stone|stones|pebbles?|shards?|amber|emerald|opal|jade|amethyst|agate|quartz|onyx|malachite|garnet|topaz|aquamarine|turquoise|jasper|coral|obsidian|lapis lazuli|zircon|tourmaline|bearings)\b/,gem],
 [/\b(?:costume|clothes|clothing|uniform|jacket|coat|dress|vest|shirt|tunic|outfit|silk|fabric|cloth)\b/,robe],
 [/\b(?:mantle|scarf|shawl|veil|wraps?|wings?)\b/,cloak],
 [/\b(?:sandals|shoes|slippers|greaves|socks)\b/,boots],
 [/\b(?:hat|cap|hood|headdress)\b/,hat],
 [/\b(?:bread|cheese|meat|meal|fruit|food|cake|salt|pepper|candy|honey|spices?|flour|wheat|sugar|cloves|ginger|garlic|apple)\b/,supplies],
 [/\b(?:mushroom|fungus|root|flower|bamboo|moss|herb|leaves|leaf|plant|petals?|seed|sap|berries|berry|blossom|rose|sprig)\b/,leaf],
 [/\b(?:sling|string|cord|wire|thread|chain|lasso)\b/,rope],

 [/\b(?:pole|cane|scepter|sceptre|baton)\b/,wand],
 [/\b(?:lance|glaive|halberd)\b/,spear],
 [/\bwar pick\b/,axe],

 [/\b(?:blade|weapon)\b/,items[2][2]],
 [/\b(?:tome|manual|codex|diary|ledger|atlas)\b/,items[5][2]],
 [/\b(?:case|coffer|crate|box|casket)\b/,box],
 [/^(?:platinum|silver|gold|copper|electrum|trade bar)\b/,coin],
 [/\bwondrous\b/,charms]
]
// Liquid inventory art. Shared gold edging and glass highlights, distinct silhouettes and seals.
const waterskin=art(
 path('M79 35C121 13 151 97 109 142L98 131C130 87 117 38 80 46Z','#915333')+
 path('M51 14H86L82 42H55Z','#b87b45')+flat('M58 18H68L66 39H60Z','#ebaf68')+
 path('M49 37H87L83 56C88 74 117 82 115 115Q113 152 68 155Q21 158 17 118C13 84 52 70 49 37Z','#783d31')+
 path('M56 50H77C75 78 107 82 105 114Q103 143 67 145Q29 147 27 118C24 91 57 78 56 50Z','#bd713b','none')+
 flat('M55 67Q55 105 34 125Q25 105 43 86Z','#e9a962')+
 path('M44 33H92V46H44ZM49 51H85V61H49Z','#6c3929')+
 '<path d="M27 99Q5 135 59 149M108 97Q128 133 79 149" fill="none" stroke="#ffe39f" stroke-width="3" stroke-dasharray="4 7"/>'+
 path('M67 86C64 94 50 106 50 116A17 17 0 0 0 84 116Q84 107 67 86Z','#28788c')+
 path('M57 116Q57 122 63 124','none','#a2f9ef',5),14);
const vessels={
 round:['M55 36H89V57C148 77 136 154 83 156H61C8 154 -4 77 55 57Z','M27 92Q50 81 74 92T117 92Q134 137 82 148H62Q12 138 27 92Z','M51 70Q31 78 30 101'],
 crystal:['M54 34H90V56L128 86L112 140L72 158L32 140L16 86L54 56Z','M25 91Q50 81 72 91T119 91L105 134L72 150L39 134Z','M31 87L55 68'],
 flask:['M57 37H87V71L128 132Q136 151 115 151H29Q8 151 16 132L57 71Z','M50 95Q64 87 94 95L120 135Q124 143 111 143H33Q20 143 24 135Z','M51 88L28 126'],
 vial:['M58 34H86V62L104 78V132Q104 154 72 156Q40 154 40 132V78L58 62Z','M47 90Q60 82 72 89T97 89V130Q97 147 72 149Q47 147 47 130Z','M52 84V113'],
 square:['M54 35H90V56L119 71L124 139L110 153H34L20 139L25 71L54 56Z','M32 88Q49 80 75 88T112 88L116 134L106 145H38L28 134Z','M39 78L36 111'],
 wine:['M59 26H85V76Q106 78 106 102V151H38V102Q38 78 59 76Z','M45 98Q72 92 99 98V144H45Z','M49 97V120']
};
function bottle(shape,shade,light,seal,angle=0){
 const [outline,fluid,shine]=vessels[shape];
 return art(path('M53 11H91L86 37H58Z','#ad6738')+flat('M60 15H69V28H61Z','#eeb570')+
 path(outline,'#313956')+path(fluid,shade,light,3)+flat(fluid,light+'55')+
 path('M49 29H95V42H49ZM54 49H90V56H54Z',brass)+flat('M54 32H75V37H54Z',cream)+
 path(shine,'none','#fff7db',6)+path('M81 65L89 71','none',light,4)+seal+glint(105,66,8),angle);
}
const bottles={
 mana:bottle('crystal','#2939b5','#56baff',glint(72,114,21),-7),
 speed:bottle('vial','#126958','#5df8b4',flat('M73 91L53 120H69L63 141L91 108H74L84 91Z',cream),15),
 poison:bottle('round','#37601f','#95da49',flat('M58 125C35 101 59 92 72 92S109 101 86 125V135H58Z',cream)+flat('M54 106L68 110V118H57ZM90 106L76 110V118H87ZM69 125H75V136H69Z',ink),-9),
 fire:bottle('flask','#b22928','#ff8d36',flat('M71 137Q44 135 61 109L66 117L76 94Q81 110 89 116Q97 137 71 137Z','#fff1a7')),
 frost:bottle('crystal','#1689ac','#90f7ff',path('M72 94V136M54 105L90 125M54 125L90 105','none',cream,6)),
 power:bottle('square','#932c27','#f55b36',flat('M49 114L72 92L95 114H83V133H61V114Z',cream),-6),
 ward:bottle('square','#18519a','#58bfd6',path('M51 100L72 95L93 100V114Q91 128 72 137Q53 128 51 114Z','#30599d',cream,5)),
 air:bottle('round','#476690','#9ce8ef',path('M44 108H80Q100 106 90 97M55 120H90Q107 121 96 131','none',cream,6),8),
 sight:bottle('crystal','#702580','#dd7adb',path('M45 113Q72 87 99 113Q72 140 45 113Z',cream)+flat('M72 101A12 12 0 1 0 72.1 101Z',ink)+glint(74,109,5)),
 love:bottle('round','#bc2362','#ff80ab',flat('M72 135L48 111C44 93 64 89 72 102C80 89 100 93 96 111Z',cream),9),
 wine:bottle('wine','#661834','#c25970',path('M39 103H105V133H39Z','#eeca8b')+flat('M72 105L83 118L72 131L61 118Z','#8c2540'),9),
 oil:bottle('square','#905119','#f8bf4e',flat('M72 95C70 104 55 112 55 121A17 17 0 0 0 89 121Q89 111 72 95Z','#713e2c'),6),
 tonic:bottle('flask','#137977','#57e4c5',glint(72,119,14),-8),
 vial:bottle('vial','#526586','#a9c5d9',glint(75,119,9),12)
};
function liquidArt(label){
 if(/\bwater\s?skins?\b/.test(label))return waterskin;
 if(/\bholy water\b/.test(label))return water;
 if(/\b(?:potions?|elixirs?|draught|philter|tonic|serum)\b/.test(label)){
  if(/heal|health|vitality|wellness|reprieve/.test(label))return healing;
  if(/resistance|invulnerab|heroism|protection/.test(label))return bottles.ward;
  if(/poison|harm|malice|venom/.test(label))return bottles.poison;
  if(/strength|growth|pugilism|giant/.test(label))return bottles.power;
  if(/speed|climbing|steps|exertion|tireless/.test(label))return bottles.speed;
  if(/fire|dragon|flame/.test(label))return bottles.fire;
  if(/freeze|freezing|cold|ice|frost/.test(label))return bottles.frost;
  if(/night|moon|sleep|dream/.test(label))return items[3][2];
  if(/flying|fog|water|aqueous|gas|invisib|breathing/.test(label))return bottles.air;
  if(/clairvoy|mind|comprehension|sight/.test(label))return bottles.sight;
  if(/love|friendship|life sharing|charm/.test(label))return bottles.love;
  if(/magic|mana|spell|attune/.test(label))return bottles.mana;
  return bottles.tonic;
 }
 if(/\b(?:wine|liquor|ale|mead)\b/.test(label))return bottles.wine;
 if(/^(?:oil|flask of oil)\b/.test(label))return bottles.oil;
 if(/^(?:poison|basic poison|venom|acid)\b/.test(label))return bottles.poison;
 if(/^(?:antitoxin|tincture)\b/.test(label))return bottles.tonic;
 if(/alchemist.s fire/.test(label))return bottles.fire;
 if(/^(?:vial|bottle|glass bottle|flask)(?:$|,| \()/.test(label))return bottles.vial;
}

// Additional miniature illustrations, in the same 144 × 168 view box as the original set.
const illustratedGoods=(()=>{
 const wood='#99502e',tan='#db934b',green='#438655',lime='#a8db69',sea='#187f86',sky='#82dbea',violet='#8358bd',rose='#ff8280',steel='#668197';
 const line=(d,c=cream,w=5)=>path(d,'none',c,w);
 const stone=(x,y,r,f)=>disc(x,y,r,f,'none');
 const turn=(n,svg,x=72,y=84)=>'<g transform="rotate('+n+' '+x+' '+y+')">'+svg+'</g>';
 const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
 const rules=[];
 const icon=(re,body,angle=0)=>rules.push([re,art(body,angle)]);
 const stalk=path('M65 152L68 18H78L81 152Z',wood)+line('M73 130V65',tan,3);
 // Writing gear. Keep the complete pen-and-ink set for the calligrapher.
 const nib=path('M58 123H86L91 137L72 161L53 137Z',tan)+flat('M58 129H72V155L56 137Z',cream)+line('M72 140V159',ink,4)+stone(72,138,5,ink);
 const plume=path('M70 112C29 79 42 29 94 6L102 39L90 51L103 47L101 66L82 81L96 77Q93 98 70 112Z',sea)+
  flat('M69 107Q28 55 93 10L81 39L63 51L76 49Z',sky)+line('M70 114Q68 77 89 25',cream,4);
 icon(/\b(?:ink ?pens?|pens?|quills?)\b/,plume+path('M62 100H82V126H62Z',plum)+nib+
  path('M56 107H88V120H56Z',brass)+disc(72,113,8,mint)+glint(47,56,10),28);
 icon(/\b(?:inks?|inkwells?)\b/,path('M49 20H95L89 56H55Z',wood)+flat('M54 23H72V46H58Z',tan)+
  path('M45 55H99V74L129 98V137L112 151H32L15 137V98L45 74Z',ink)+
  flat('M18 99L48 76H95L125 99Z','#535084')+path('M34 99H110V137H34Z','#383463','#7166b5')+
  flat('M38 133V104L86 104Q52 112 38 133Z',violet)+path('M39 43H105V62H39ZM48 70H96V77H48Z',brass)+
  path('M72 88C65 100 54 107 54 119A18 18 0 0 0 90 119C90 107 79 100 72 88Z',ink)+
  line('M62 119Q62 125 68 126M23 107V124',sky,5)+glint(38,84,13),-6);
 icon(/\b(?:paper|papers)(?:$| \()/,path('M18 28H113V148H18Z',tan)+path('M30 17H98L126 45V138H30Z',linen)+
  flat('M33 20H96V48L33 111Z',cream)+path('M98 17L126 45H98Z',brass)+line('M46 62H103M46 78H91M46 94H105M46 110H72',wood,5),10);
 icon(/\bparchments?\b/,path('M22 29Q72 8 128 26L119 65L111 70L118 75L110 139Q34 161 14 136L22 83L36 77L24 71Z','#cd8241')+
  flat('M32 34Q73 20 117 32L102 128Q63 142 25 130Z',linen)+line('M51 51H98M47 65H91M43 79H94M40 93H59',brass,5)+
  path('M66 126L57 156L74 149L86 158L93 124Z',plum)+disc(80,115,22,red)+glint(80,115,13),-11);
 icon(/\b(?:letters?|missives?|envelopes?)\b$/,path('M9 40H135V132H9Z',tan)+path('M9 132L72 75L135 132Z',linen)+
  path('M9 40H135L72 98Z',cream)+disc(72,92,19,red)+glint(72,92,11),-11);
 const stamp=path('M59 86V69C12 15 121 9 90 60L81 70V86Z',plum)+line('M55 48Q54 40 63 37',rose,6)+
  path('M49 75H93V89H49ZM39 112L54 88H89L105 112V127H39Z',brass)+line('M45 112H99',gold,5);
 icon(/\b(?:sealing wax|candle wax)\b/,turn(30,path('M85 12H115V146H85Z',red)+line('M94 20V137',rose,7))+
  turn(-23,stamp,60,120)+path('M25 141Q31 124 52 130Q81 119 91 141Q84 159 49 153Q18 157 25 141Z',red)+glint(62,140,10));
 icon(/\bchalk\b/,path('M49 19H85V143L62 149L49 140Z',linen)+flat('M51 22H70V141L51 136Z',cream)+
  path('M49 19Q65 6 85 19Q69 33 49 19Z',cream)+path('M92 86L116 80L126 136L102 143Z',sky)+
  stone(32,124,6,cream)+stone(30,147,4,linen)+stone(87,153,5,cream),26);
 icon(/\b(?:map(?: or scroll)?|scroll) cases?\b/,path('M49 126C-2 116 6 43 51 35','none',gold,11)+line('M49 126C-2 116 6 43 51 35',wood,5)+
  path('M45 18H109V151H45Z',leather)+flat('M51 26H67V141H51Z',tan)+path('M39 11H115V42H39ZM39 133H115V156H39Z',sea)+
  path('M45 85H109V102H45Z',brass)+path('M77 68L95 93L77 116L59 93Z',ink)+glint(77,93,14),25);
 // Recognisable tools above the same leather roll, with a trade-specific clasp.
 const roll=(tools,color,clasp)=>tools+path('M13 88L72 98L131 88L123 148Q72 162 21 148Z',color)+
  flat('M22 119L72 130L122 113L118 144Q72 155 26 144Z','#34263966')+
  path('M15 106L72 116L129 106L127 123L72 134L17 123Z',leather)+disc(72,124,17,brass)+disc(72,124,9,clasp);
 const rule=path('M54 14H90V114H54Z',tan)+line('M56 31H74M56 45H66M56 59H74M56 73H66M56 87H74',wood,5);
 const mallet=path('M63 41H81V114H63Z',tan)+path('M37 17H107V59H37Z',wood)+path('M35 14H51V62H35ZM93 14H109V62H93Z',brass);
 const chisel=path('M64 46H80V113H64Z',leather)+path('M55 10H89L81 57H63Z',steel)+flat('M57 12H87L85 25H59Z',cream)+line('M62 60H82',gold,8);
 const spool=path('M46 33H98V92H46Z',plum)+path('M37 22H107V38H37ZM37 87H107V103H37Z',tan)+
  line('M49 54L95 43M49 67L95 56M49 80L95 69M78 85L96 81',rose,6);
 const awl=path('M72 5L80 68H64Z',sky)+path('M60 60H84V119H60Z',brass)+line('M61 68H83',gold,6);
 const left=tool=>turn(-21,tool,69,112),right=tool=>turn(23,tool,86,112);
 const brush=path('M65 57H79L83 149L72 159L61 149Z',leather)+
  path('M72 8Q113 45 84 66H60Q43 51 64 34Z',mint)+flat('M61 57Q56 39 75 27L70 48Z',cream)+path('M57 58H87V78H57Z',brass);
 const cog=(x,y,r)=>'<g transform="translate('+x+' '+y+') scale('+r/40+')">'+
  repeat(8,i=>turn(45*i,path('M-8 -27V-41H8V-27Z',brass),0,0))+disc(0,0,31,brass)+disc(0,0,16,ink)+'</g>';
 const shinyDot=(cx,cy,r,color)=>disc(cx,cy,r,color)+line('M'+(cx-r*.58)+' '+cy+'q0 -7 6 -9',cream,5);
 icon(/\bcarpenter.s tools\b/,roll(left(mallet)+right(rule),leather,sky));
 icon(/\bwoodcarver.s tools\b/,roll(left(chisel)+right(awl)+path('M49 51L77 25L90 77L70 99Z',tan)+line('M59 58L69 52L76 71',wood),green,linen));
 icon(/\bmason.s tools\b/,roll(left(chisel)+right(path('M48 12H96V66L72 93L48 66Z',steel)+line('M58 20V56',cream)+path('M63 67H81V116H63Z',wood)),steel,red));
 icon(/\bleatherworker.s tools\b/,roll(left(awl)+right(spool),wood,red));
 icon(/\bweaver.s tools\b/,turn(21,spool,70,52)+line('M109 70Q143 111 102 117',rose,8)+
  disc(55,109,44,sea)+line('M16 99Q58 100 75 145M21 86Q68 89 86 134M31 74Q82 81 95 119M49 94L77 77M63 102L90 90M78 115L95 105',mint,6)+
  path('M72 137L112 40L124 47Z',cream)+disc(119,40,8,steel));
 icon(/\bcobbler.s tools\b/,left(mallet)+path('M18 73L67 66Q72 104 117 106Q137 106 135 133H18Z',leather)+
  path('M14 131H136V144H69L54 138V148H14Z',brass)+line('M56 85L77 77M65 98L87 88M79 109L99 99',linen,6)+glint(117,113,9));
 icon(/\bsmith.s tools\b/,turn(30,mallet)+path('M8 79H136V101H112Q79 124 121 137V150H32V137Q74 119 39 105Q17 101 8 79Z',steel)+
  flat('M46 88H133V98H46Z',sky)+line('M37 140H114',ink,6)+glint(28,64,13));
 icon(/\btinker.s tools\b/,roll(left(awl)+right(rule)+cog(65,54,43),sea,red));
 icon(/\bthie(?:f|ves).{0,2} tools\b/,roll(left(line('M73 107V21H93V37',gold,10))+line('M72 100V40L56 28L75 13',sky,9)+
  right(line('M72 105V45',gold,9)+disc(72,29,17,ink)+disc(72,29,8,brass)),ink,mint));
 icon(/\b(?:climber.s|climbing) kit\b/,turn(35,path('M34 51A38 38 0 0 1 110 51V111A38 38 0 0 1 34 111Z M54 51V111A18 18 0 0 0 90 111V51A18 18 0 0 0 54 51Z',steel).replace('<path ','<path fill-rule="evenodd" ')+
  path('M28 59H60V104H28Z',red)+line('M34 70H54M34 83H54',rose,4))+line('M13 155Q40 109 66 131T131 133',gold,14)+line('M13 155Q40 109 66 131T131 133',leather,7));
 const flask=(color,sheen)=>path('M53 21H91V64L128 121Q146 148 115 148H29Q0 148 16 122L53 64Z',ink)+
  path('M43 89Q70 78 101 89L123 126Q133 142 115 142H28Q12 142 21 127Z',color)+
  path('M46 15H98V34H46Z',brass)+line('M63 46V63M48 92L32 119',cream)+stone(79,105,6,sheen)+stone(95,122,9,sheen);
 icon(/\balchemist.s supplies\b/,turn(-7,flask(sea,mint))+turn(26,path('M72 16H105V117A16.5 16.5 0 0 1 72 117Z',ink)+
  path('M77 69H100V117A11.5 11.5 0 0 1 77 117Z',violet)+path('M68 14H109V27H68Z',brass)+line('M82 36V56M83 78V93',cream,4))+glint(53,113,12));
 icon(/\bpoisoner.s kit\b/,flask('#397c4b',lime)+path('M48 108C48 75 97 74 97 108Q97 121 85 121V133H60V121Q48 121 48 108Z',linen)+
  stone(62,105,7,ink)+stone(83,105,7,ink)+line('M72 123V132',ink,4)+glint(97,55,12),-7);
 icon(/\bherbalism kit\b/,turn(29,path('M60 27Q72 2 84 27L77 99H67Z',tan))+
  path('M58 89Q8 79 11 23Q69 31 58 89Z',green)+path('M61 73Q32 27 80 7Q99 49 61 73Z',lime)+
  line('M32 49L65 97L70 34',linen,4)+path('M13 79H131Q126 121 93 132L109 146H35L51 132Q18 121 13 79Z',sea)+
  path('M10 74H134V91H10Z',mint)+path('M56 108L72 99L88 108L72 125Z',lime));
 icon(/\bbrewer.s supplies\b/,path('M47 25H97V56Q125 70 121 116L113 148H31L23 116Q18 71 47 56Z',wood)+
  path('M24 88Q64 74 120 86L113 135H31Z',tan)+path('M44 12H100V34H44Z',brass)+
  line('M55 42V60L40 76M36 95L39 113',cream,6)+line('M80 128V74',green,7)+
  repeat(3,i=>path('M80 '+(94+i*13)+'q-16 -1 -19 -16q17 2 19 16q3 -14 19 -16q-2 15 -19 16Z',lime)),8);
 icon(/\b(?:painter.s supplies|paint|pigments?)\b/,path('M87 29C16 -5 -18 119 43 144C91 166 146 127 120 100Q111 94 93 101Q68 101 82 80Q127 52 87 29Z',tan)+
  shinyDot(59,48,14,red)+shinyDot(32,84,14,sky)+shinyDot(44,121,13,green)+shinyDot(85,129,12,violet)+turn(24,brush,72,120));
 icon(/\b(?:cartographer.s tools|drafting compass)\b/,path('M10 81L55 62L94 81L133 66V131L93 151L54 132L10 149Z',linen)+line('M55 63V132M94 83V149',brass,4)+
  path('M64 35L76 41L22 140L27 100ZM67 43L81 35L118 100L122 140Z',steel)+line('M41 83H104',gold,7)+path('M65 10H79V32H65Z',brass)+disc(72,39,19,brass)+disc(72,39,9,mint));
 icon(/\bnavigator.s tools\b/,disc(72,94,59,leather)+disc(72,94,48,ink)+repeat(8,i=>turn(i*45,line('M72 48V56',gold,4),72,94))+
  path('M72 27L84 90L117 96L84 102L72 142L60 102L27 96L60 90Z',mint)+path('M72 26L84 95H60Z',red)+disc(72,95,10,brass)+glint(106,37,13),14);
 icon(/\bdisguise kit\b/,path('M7 38L72 58L137 38L122 105L72 142L22 105Z',plum)+
  path('M72 58L137 38L122 105L72 142Z',violet)+path('M21 64Q52 60 60 89Q34 98 21 64ZM123 64Q92 60 84 89Q110 98 123 64Z',ink)+
  line('M56 111Q72 127 88 111',cream,5)+glint(72,63,14),-6);
 icon(/\bforgery kit\b/,turn(20,plume+nib)+path('M20 55L89 70L75 151L6 134Z',linen)+
  line('M33 76L69 84M29 91L63 99M27 107L44 111',wood,5)+'<g transform="translate(41 23) scale(.95)">'+stamp+'</g>'+disc(80,132,19,red)+glint(80,132,12));
 icon(/\bpotter.s tools\b/,turn(24,stalk)+path('M38 30H99L89 59C145 81 118 128 98 146H39C20 121 -5 85 47 59Z','#bb5b40')+
  path('M35 22H102V40H35ZM15 86H122V113H15Z',sea)+line('M23 93L36 106L52 93L68 106L84 93L100 106L115 93',linen,4)+line('M52 63L36 75',cream,6));
 icon(/\bglassblower.s tools\b/,line('M72 13V95',gold,14)+line('M72 15V80',steel,8)+path('M59 71H85L94 91C132 117 100 155 72 155C43 155 12 117 50 91Z',red)+
  stone(72,121,28,tan)+stone(72,122,19,gold)+line('M48 115L58 104',cream,7)+glint(109,98,12),32);
 icon(/\bjewel(?:l)?er.s tools\b/,path('M49 43L66 22H111L130 43L89 90Z',sea)+path('M49 43H130M66 22L74 43L89 90L103 43L111 22',mint)+
  path('M36 93L59 120L30 154L9 135Z',brass)+disc(78,85,43,ink)+disc(78,85,33,sea)+path('M51 77L63 64H92L104 77L78 108Z',mint)+glint(70,69,12));
 // Separate common travel supplies that share a generic equipment key.
 icon(/^blankets?\b/,path('M18 32H124V135H18Z',plum)+path('M15 34Q15 20 32 20H118V108H30Q15 108 15 122Z',sea)+
  line('M17 72H118M17 94H118',mint,5)+line('M18 83H118',gold,4)+path('M31 108H124V127H31Q12 118 31 108Z',linen)+
  repeat(7,i=>line('M'+(32+i*14)+' 133v13',tan,7)),11);
 // A travel oil lamp with a glass chimney, exposed wick and brass reservoir.
 const oilLamp=path('M98 101C143 75 144 141 103 134','none',gold,9)+
  path('M48 12H91L87 41C87 58 110 62 107 87Q106 100 94 109H44Q27 96 32 75C36 61 51 55 51 40Z','#37737b')+
  line('M58 24V42Q58 52 47 65',mint,5)+
  path('M70 101C43 99 45 77 61 61L62 75Q75 60 69 35C100 63 100 98 70 101Z','#f47429','#ffbc4a',4)+
  path('M69 100Q54 93 73 70Q86 92 69 100Z','#fff4b9','none')+
  path('M63 104V93H76V104Z',wood)+path('M43 102H96L113 118Q116 137 91 141L101 153H38L47 141Q22 137 26 118Z',brass)+
  line('M30 119H108M46 141H92M47 13H92',gold,6)+line('M41 128H54',linen,5);
 icon(/^(?:oil )?lamps?\b/,oilLamp);
 icon(/^(?:lantern,? )?bullseye(?: lantern)?\b/,disc(72,32,24,ink)+disc(72,32,16,leather)+
  path('M18 63L41 31H103L126 63V131L108 151H36L18 131Z',steel)+path('M30 52H114M29 136H114','none',gold,6)+
  disc(72,95,48,brass)+disc(72,95,39,wood)+disc(72,95,30,'#ffc246')+glint(72,95,24));
 icon(/^pouch(?:es)?(?:$| \()/,path('M24 39L63 18L85 40L117 24L96 63C172 142 93 157 55 149C7 145 2 104 47 65Z',leather)+
  path('M33 66Q66 49 108 61L104 77Q70 68 37 81Z',brass)+line('M41 90Q21 119 46 131',tan,7)+
  line('M84 69L99 103M90 69L80 116',gold,5)+disc(99,105,8,sea)+disc(80,115,8,mint),-8);
 icon(/^component pouch\b/,path('M15 55H129V140L72 154L15 140Z',plum)+path('M17 65L8 25L40 17L53 52ZM88 66L98 16L128 26L117 75Z',sea)+
  path('M53 56L72 5L91 56Z',sky)+path('M8 52H136V91L72 117L8 91Z',violet)+line('M19 61H125',gold,4)+
  path('M72 72L98 101L72 133L46 101Z',ink)+glint(72,101,17));
 icon(/^sacks?(?:$| \()/,path('M34 12L67 25L102 12L87 53Q132 82 132 145Q80 158 12 145Q9 87 50 53Z',tan)+
  flat('M49 62Q12 114 107 147L15 142Q15 90 49 62Z',leather)+path('M38 47H99V61H38Z',wood)+
  turn(13,path('M68 94H105V131H68Z',leather)+line('M73 101L80 94M91 101L98 94M74 130L81 123M92 130L99 123',linen,4)));
 const link=(x,y)=>'<g transform="translate('+x+' '+y+')">'+line('M-19 -9A19 19 0 0 1 19 -9V9A19 19 0 0 1 -19 9Z',gold,17)+
  line('M-19 -9A19 19 0 0 1 19 -9V9A19 19 0 0 1 -19 9Z',steel,11)+line('M-18 -12L-18 2',cream,4)+'</g>';
 icon(/^chain(?:$| \()/,link(72,44)+link(72,124)+line('M72 54V114',gold,18)+line('M72 54V114',iron,11)+glint(91,36,10),36);
 icon(/^string(?:$| \()/,disc(68,73,53,brass)+line('M30 38Q32 95 101 109M46 27Q48 84 112 96M63 22Q66 72 117 79M77 22Q87 54 119 61M20 56Q37 102 81 122',linen,7)+
  line('M17 86Q42 61 89 27M26 101L103 42M42 115L114 59',tan,9)+line('M101 114Q140 154 69 144Q24 139 19 155',linen,6));
 icon(/^soap\b/,path('M15 78Q15 64 28 59L110 58Q129 57 129 78V113Q129 135 105 135H33Q15 135 15 114Z',sea)+
  path('M14 81Q14 53 37 53H107Q129 53 129 81Q129 107 106 107H37Q14 107 14 81Z',mint)+shinyDot(94,36,18,blue)+shinyDot(50,25,11,sky)+glint(44,79,15)+glint(117,66,10),-19);
 icon(/\bperfume\b/,path('M44 26L57 10H87L100 26L72 56Z',rose)+path('M44 26H100M72 11V42')+
  path('M53 62L14 99L35 146H109L130 99L91 62Z',plum)+path('M53 62L44 99L57 146H87L100 99L91 62Z',red)+
  path('M46 43H98V64H46Z',brass)+flat('M22 97L47 76L37 110Z',rose)+glint(72,103,22)+glint(102,35,10));
 icon(/^abacus\b/,path('M10 25H134V143H10Z',leather)+path('M23 37H121V131H23Z',ink)+
  repeat(4,i=>line('M23 '+(49+i*23)+'H121',gold,4)+repeat(3,j=>disc(35+j*20+(j<i?0:33),49+i*23,9,i%2?mint:red))),-8);
 icon(/^rations?\b/,path('M11 51Q6 26 37 18H72L109 89L39 120Z',tan)+line('M26 55L60 38M39 75L76 57',linen,8)+
  path('M73 105L102 39Q114 23 129 45L111 114Z',red)+line('M101 55L125 65M90 81L119 91',rose,7)+
  path('M12 78L72 101L131 77L115 147H28Z',green)+path('M64 96H80V148H64Z',leather)+disc(72,116,10,brass));
 icon(/^bucket\b/,line('M21 79Q18 -41 123 61',gold,7)+path('M14 65H130L115 139Q72 159 29 139Z',leather)+
  line('M40 82L47 140M72 82V146M104 82L97 140',tan,6)+path('M14 63Q72 28 130 63Q72 96 14 63Z',ink)+
  path('M19 86Q72 105 125 86L122 100Q72 119 22 100ZM26 124Q72 142 118 124L115 138Q72 156 29 138Z',steel),-9);
 // Travelling gear and implements
 icon(/\bbaskets?\b/,line('M25 77C25 5 119 5 119 77',gold,15)+line('M25 77C25 5 119 5 119 77',wood,8)+
 path('M10 71H134L116 144H28Z',tan)+line('M20 96H124M24 117H119M30 135H114',wood,9)+
 line('M36 76L45 140M60 78L63 140M85 78L81 140M108 76L99 140',gold,6)+path('M8 64H136V81H8Z',wood));
 icon(/\b(?:shovels?|spade)\b/,stalk+path('M44 10H100Q101 58 72 58Q43 58 44 10Z',wood)+path('M56 22H88Q86 43 72 45Q58 42 56 22Z',ink)+path('M38 98H106V125L72 159L38 125Z',steel)+flat('M72 102H101V123L72 151Z',sky)+line('M72 91V128',gold,8),27);
 icon(/\b(?:crowbar|pry bar)\b/,path('M53 151L66 56C72 6 121 1 121 46L103 57Q102 22 87 51L74 148L61 159Z',steel)+line('M64 134L77 54Q81 27 100 27',sky,6)+path('M58 103L81 106L76 137L53 134Z',wood),18);
 icon(/\bladders?\b/,repeat(5,i=>path('M40 '+(24+i*27)+'h66v9H40Z',tan))+path('M28 9H43V157H28ZM101 9H116V157H101Z',wood)+line('M35 14V146M108 14V146',tan,4),10);
 icon(/\b(?:lock|padlock)\b/,path('M34 82V50A38 38 0 0 1 110 50V79H93V50A21 21 0 0 0 51 50V82Z',steel)+path('M18 68H126V139L110 154H34L18 139Z',brass)+path('M28 78H116V131L103 143H41L28 131Z',tan)+disc(72,101,13,ink)+flat('M65 103H79L86 131H58Z',ink)+glint(108,76));
 icon(/\b(?:manacles?|shackles|handcuffs)\b/,line('M40 66L104 98',steel,14)+disc(72,83,12,ink)+repeat(2,i=>{const x=41+62*i,y=54+60*i;return disc(x,y,35,steel)+disc(x,y,21,ink)+path('M'+(x-15)+' '+(y+17)+'h30v18h-30Z',tan)+stone(x,y+26,5,ink)}));
 icon(/\b(?:broom|broomstick)\b/,stalk+path('M55 87H89L115 153H29Z',tan)+line('M61 103L49 148M72 98V151M83 103L95 148',wood)+path('M51 81H93V102H51Z',red)+glint(74,93),24);
 icon(/\b(?:grappling hook|anchor)\b/,disc(72,29,19,steel)+disc(72,29,8,ink)+path('M63 45H81V125Q103 124 113 99L97 102L122 70L138 110L126 105Q120 139 72 155Q24 139 18 105L6 110L22 70L47 102L31 99Q41 124 63 125Z',steel)+path('M36 58H108V71H36Z',tan)+line('M72 79V132',sky,4),-13);
 icon(/\b(?:fishing tackle|fishhook|fishing rod)\b/,line('M52 12Q114 42 90 78',cream,4)+disc(88,75,10,tan)+path('M82 83H95V124C95 166 24 158 28 108L18 109L41 80L55 116L42 110C39 143 82 146 82 119Z',steel)+disc(53,41,21,red)+flat('M33 43H73Q53 79 33 43Z',cream));
 icon(/\b(?:magnifying glass|lens)\b/,path('M62 89H82L87 155H57Z',wood)+disc(72,59,49,tan)+disc(72,59,39,sea)+flat('M42 75Q20 24 90 26Z',sky)+line('M49 46Q55 35 69 35')+glint(90,68,12),32);
 icon(/\b(?:spyglass(?! case)|telescope)\b/,path('M58 156V93H86V156Z',wood)+path('M49 110V53H95V110Z',brass)+path('M38 70V21H106V70Z',steel)+path('M32 17H112V32H32ZM43 58H101V75H43ZM48 138H96V154H48Z',tan)+line('M54 36V54M62 81V101'),36);
 icon(/\b(?:spyglass case|suitcase|briefcase)\b/,path('M43 61V29H101V61H88V43H56V61Z',wood)+path('M9 54H135V141H9Z',wood)+path('M11 57H133V95H11Z',tan)+path('M30 54H46V141H30ZM99 54H115V141H99Z',ink)+path('M56 80H88V108H56Z',brass)+disc(72,94,6,ink),-6);
 icon(/\b(?:cook.s utensils|wok|frying pan|skillet)\b/,path('M61 85V13Q72 2 83 13V85Z',wood)+disc(72,23,5,ink)+disc(72,105,51,steel)+disc(72,105,42,ink)+path('M42 112Q38 81 64 90Q86 66 99 96Q116 122 84 126Q52 144 42 112Z',cream)+stone(72,107,15,'#faab28'),30);
 icon(/\b(?:teapot|kettle)\b/,line('M39 85Q16 6 78 20Q129 27 107 87',gold,10)+path('M31 104L6 68H29L52 87Q73 48 114 80L127 117L100 147H49Z',sea)+path('M38 77Q73 40 111 77Z',mint)+disc(73,53,8,tan)+line('M51 129H105',gold)+glint(74,105,18));
 icon(/\b(?:candle|candles)\b/,path('M51 67H93V142H51Z','#e3ac63')+path('M51 63H93V85Q84 103 79 81H74V111Q60 124 60 90H51Z',cream)+path('M73 58Q38 49 76 6Q111 55 73 58Z','#ef662e')+flat('M72 54Q60 50 74 27Q88 53 72 54Z',cream)+path('M19 131H125L104 153H40Z',brass));
 icon(/\b(?:healing patch|bandages?|healer.s kit|medical kit)\b/,path('M42 57V29H102V57H90V42H54V57Z',wood)+path('M15 53H129L136 134L116 145H26L8 134Z',red)+line('M18 69H127',rose,7)+flat('M60 76H84V96H105V118H84V138H60V118H39V96H60Z',cream));
 icon(/\bcalligrapher.s supplies\b/,path('M33 80H91L116 109V148H12V109Z',ink)+path('M26 73H99V91H26Z',brass)+path('M69 77Q66 19 134 8L122 46L100 53L113 58L77 81Z',sky)+line('M67 88L117 26')+path('M34 105H93V136H34Z',violet)+glint(65,120,12));
 icon(/\b(?:map|chart|treasure map)\b/,path('M8 38L49 21L94 38L136 19V132L94 147L49 131L8 148Z','#f3cf82')+flat('M49 26L94 43V140L49 126Z','#bc864e')+path('M15 78L30 47L49 74Z',green)+line('M23 111Q67 49 79 113Q96 144 114 67',wood,5)+line('M101 48L126 75M126 48L101 75',red,9),-6);
 // Foraging, brewing and provisions
 icon(/\b(?:mushrooms?|shrooms?|bolete|truffle|fungus|candlecap)\b/,path('M57 70H85Q86 124 104 143Q72 164 40 143Q58 118 57 70Z','#dfb578')+path('M9 89Q9 20 72 16Q135 20 135 89Q74 105 9 89Z',red)+stone(44,63,12,cream)+stone(89,43,14,cream)+stone(107,76,7,cream)+line('M64 111L56 135'),13);
 icon(/\b(?:fish|salmon|trout|koi|sardines?)\b/,path('M72 121Q9 61 73 14Q135 63 72 121L106 152L72 143L38 152Z',sea)+path('M50 50Q71 69 94 50L107 76L137 94L101 91Q94 108 72 121Q38 94 50 50Z',sky)+path('M40 60L12 102L42 89Z',mint)+disc(70,40,6,ink)+line('M64 73L83 79M66 91L80 96',sea),39);
 icon(/\b(?:egg|eggs|chrysalis)\b/,path('M72 12C38 12 -24 147 72 154C168 147 106 12 72 12Z','#90d6bc')+stone(55,80,12,sea)+stone(84,54,7,sea)+stone(94,109,15,sea)+stone(62,127,8,sea)+line('M47 59L60 36'),13);
 icon(/\b(?:feathers?|plume)\b/,path('M63 131Q15 76 86 6L104 39L88 57L109 49L103 81L84 94L98 96L71 135Z',mint)+flat('M68 123L86 12L100 41L82 63L105 55L98 79L76 97L92 99Z',sea)+line('M51 156Q80 75 85 33',cream,6),18);
 icon(/\b(?:teeth|tooth|fangs?|tusks?|talons?)\b/,path('M29 20L106 33Q133 108 38 155Q75 90 29 20Z',cream)+flat('M80 39L101 41Q120 101 52 140Q93 89 80 39Z','#ddb57f')+path('M20 19L41 7L104 15L115 46L31 37Z',wood)+disc(70,28,10,mint),15);
 icon(/\b(?:carrot|root|mandrake|ube|spud|shadowroot|radish)\b/,path('M66 70Q1 60 23 19Q59 22 66 70Q48 16 73 7Q95 12 81 63Q103 18 128 31Q129 65 78 72Z',green)+path('M36 68Q68 47 106 68Q109 112 69 156Q35 116 36 68Z','#ed7938')+line('M41 83H67M83 103H98M57 122H72',wood,6),22);
 icon(/\b(?:beri|berry|berries|fruit|apple|nut|cherries)\b/,path('M34 107Q48 54 92 21L107 14M72 43L102 101','none',green,10)+path('M76 46Q10 56 12 14Q62 7 76 46Z',lime)+disc(47,91,33,red)+disc(100,91,29,'#962856')+disc(76,125,27,rose)+glint(39,79)+glint(93,84)+glint(66,116));
 icon(/\b(?:blossom|bloom|windbloom|flower|petal|blume|thistle)\b/,repeat(6,i=>turn(60*i,path('M72 85Q25 30 72 13Q119 30 72 85Z',i%2?rose:red)))+disc(72,84,21,tan)+glint(72,84,15));
 icon(/\b(?:scarab|beetle|mite|bug|insect|firefly)\b/,line('M53 52L27 19M91 52L117 19M37 72L14 54M107 72L130 54M33 98H8M111 98H136M37 121L17 145M107 121L127 145',gold,7)+disc(72,58,29,ink)+path('M72 147Q1 129 38 70Q72 44 106 70Q143 129 72 147Z',sea)+line('M72 62V146M29 77L72 95L115 77',gold,5)+glint(50,107)+glint(94,107));
 icon(/\b(?:seashell|shell|coral)\b/,path('M54 142L13 79Q-1 46 32 52Q34 21 55 32Q72 8 89 32Q112 22 112 52Q145 45 131 79L90 142Z',rose)+line('M34 55L61 126M56 34L69 125M89 34L76 125M112 55L84 126',cream,5)+path('M45 128H99V147H45Z',tan));
 icon(/\b(?:slime|ooze|mucus|sap|glue|paste)\b/,path('M17 106Q36 94 36 68C36 9 109 11 108 69Q112 99 132 114Q153 157 95 140Q65 162 43 138Q-11 157 17 106Z',green)+flat('M25 111Q47 82 46 62Q64 9 97 51C62 63 109 112 71 129Q23 144 25 111Z',lime)+stone(61,59,8,cream)+glint(88,94,14));
 icon(/\b(?:hide|pelt|fur|leather jerkin|leather undervest)\b/,path('M14 40L43 14Q72 45 101 14L130 40Q96 78 130 126L102 153Q72 130 41 153L14 126Q46 78 14 40Z',wood)+flat('M36 42L49 32Q74 55 96 32L108 42Q82 81 110 124L96 135Q75 117 48 135L36 124Q62 82 36 42Z',tan)+line('M53 73L70 90L96 61',gold,7),6);
 icon(/\b(?:bread|loaf|rations?|pastry)\b/,path('M30 130Q8 66 49 23Q108 -7 115 61Q136 147 72 155Q47 159 30 130Z',wood)+flat('M37 114Q14 49 61 25Q116 9 106 109Q81 163 37 114Z',tan)+line('M59 34L95 47M43 59L91 76M39 90L82 106',cream,9),36);
 icon(/\b(?:cheese|cheddar)\b/,path('M9 79L89 24Q132 44 135 83V137H9Z',tan)+path('M9 79L89 24Q131 44 135 83Z','#ffe087')+stone(43,104,13,wood)+stone(80,121,9,wood)+stone(110,101,10,wood)+stone(85,58,9,tan),-9);
 icon(/\b(?:tea|ramen|broth|rice|soup|stew)\b/,path('M10 83H134Q118 158 72 144Q24 151 10 83Z',sea)+path('M9 83Q73 53 135 83Q72 111 9 83Z',tan)+line('M47 61C64 39 28 41 49 16M83 57C108 28 66 37 92 9')+line('M29 111Q68 136 115 111',sky,6));
 // Curios, magic items and Obojima technology
 icon(/\b(?:signet|seal ring)\b/,disc(72,99,49,brass)+disc(72,99,32,ink)+path('M25 52L45 18H99L119 52L103 84H41Z',tan)+path('M36 52L51 28H93L108 52L94 73H50Z',red)+glint(72,50,17),-11);
 icon(/\b(?:reliquary|periapt|sacred symbol)\b/,line('M24 14L72 69L120 14',tan,9)+disc(72,54,15,wood)+path('M72 48L120 82V131L72 157L24 131V82Z',brass)+path('M72 62L108 88V124L72 142L36 124V88Z',sea)+glint(72,103,28));
 icon(/\b(?:censer|incense burner)\b/,line('M14 98L72 11L130 98M72 18V88',gold,4)+disc(72,14,9,brass)+path('M12 96Q72 60 132 96L105 142H39Z',brass)+path('M14 94H130V111H14Z',tan)+disc(72,128,10,red)+line('M42 73Q29 53 49 38M97 72Q119 57 99 36',sky,7));
 icon(/\b(?:driftglobe|crystal ball|scrying orb)\b/,disc(72,74,58,violet)+disc(72,74,49,sea)+path('M34 86Q83 94 96 35Q140 116 59 118Z',mint,'none')+glint(55,54,20)+glint(93,89,12)+path('M28 112Q72 144 116 112L99 138L117 153H27L45 138Z',brass));
 icon(/\b(?:portable hole|well of many worlds|portal)\b/,disc(72,84,62,violet)+disc(72,84,49,ink)+line('M70 122C129 101 96 35 57 57Q29 81 59 95Q83 106 82 80',sky,6)+glint(31,48,14)+glint(110,118));
 icon(/\b(?:skull|memento mori)\b/,path('M42 144L36 112Q10 107 14 64Q16 15 72 17Q130 15 130 64Q134 107 107 112L101 144Z','#e2bc88')+disc(44,80,19,ink)+disc(100,80,19,ink)+flat('M72 91L59 114H85Z',wood)+line('M55 127V144M72 127V144M89 127V144',wood,5),-11);
 icon(/\b(?:dolls?|puppet|figurine|snugglebeast)\b/,disc(72,26,17,wood)+disc(72,60,40,tan)+disc(72,64,31,cream)+disc(61,61,4,ink)+disc(83,61,4,ink)+path('M49 91H95L124 143Q72 161 20 143Z',red)+line('M49 94L83 132M94 94L58 132',gold,6)+glint(73,124,11));
 icon(/\b(?:fan|pinwheel)\b/,path('M72 141L6 58Q72 -9 138 58Z',red)+repeat(7,i=>turn((i-3)*12,line('M72 144V36',gold,4),72,141))+disc(72,141,11,brass)+glint(83,64,13));
 icon(/\b(?:boomerang|returning stick)\b/,path('M9 138Q32 42 46 24Q59 8 80 31L136 122L116 137L58 68L26 149Z',tan)+path('M14 115L37 122L48 96L24 87ZM95 96L116 78L127 96L108 112Z',sea)+glint(58,41,11),10);
 icon(/\b(?:record|vinyl)\b/,disc(72,84,65,ink)+disc(72,84,52,ink,steel)+disc(72,84,42,ink,steel)+flat('M25 46L52 28L67 77ZM119 122L92 140L77 91Z',steel)+disc(72,84,23,red)+disc(72,84,6,ink));
 icon(/\b(?:cassette|mixtape)\b/,path('M6 38H138V133H6Z',steel)+path('M15 48H129V101H15Z',cream)+path('M21 74H123V96H21Z',sea)+disc(43,82,14,ink)+disc(101,82,14,ink)+path('M30 131L41 111H103L114 131Z',ink)+line('M28 58H94',red),-10);
 icon(/\b(?:camera|instaprint)\b/,path('M12 54H38L48 32H94L104 54H132V137H12Z',steel)+path('M12 69H132V123H12Z',wood)+disc(72,94,39,ink)+disc(72,94,27,sea)+glint(63,83,14)+disc(113,61,7,rose),-6);
 icon(/\b(?:soda|soda cans|fizzing green|bottle cap)\b/,path('M34 15H110L114 33V139L104 152H40L30 139V33Z',red)+path('M32 12H112V27H32ZM32 139H112V152H32Z',steel)+path('M31 97L113 51V83L31 129Z',cream)+disc(72,89,23,sea)+glint(72,89,15)+stone(53,47,7,cream),12);
 icon(/\b(?:battery|energy cell|spark plug|bottled lightning)\b/,path('M53 13H91V45H53Z',steel)+path('M32 33H112V147H32Z',sea)+path('M27 27H117V50H27ZM27 129H117V152H27Z',brass)+flat('M77 53L43 97H68L59 124L103 77H78L90 53Z',cream),18);
 icon(/\b(?:bicycle|bike)\b/,disc(34,108,30,ink)+disc(110,108,30,ink)+disc(34,108,21,steel)+disc(110,108,21,steel)+line('M34 108L53 66L71 108H34L55 70H97L71 108M110 108L89 39H114M54 69L46 49H31H62',gold,7)+disc(71,108,9,red));
 icon(/\b(?:glider|kite|hang glider)\b/,path('M72 13L138 90L73 140L6 90Z',sea)+flat('M72 20L71 87L13 89ZM76 90H131L75 135Z',rose)+line('M72 18V155M11 90H132',gold,5),-9);
 icon(/\b(?:gem dust|essence|soul|spirit fragment)\b/,path('M66 155C-28 123 80 59 58 11Q109 40 99 76L119 59Q147 125 66 155Z',violet)+flat('M68 146Q18 121 78 69Q81 98 104 100Q102 136 68 146Z',mint)+glint(71,115,14));
 icon(/\b(?:pouch of seeds|seed|beans?|seeds)\b/,path('M20 64Q20 12 78 21Q55 71 20 64Z',lime)+path('M61 87Q81 14 133 42Q118 94 61 87Z',green)+path('M32 97Q82 66 113 102Q118 143 68 153Q9 148 32 97Z',tan)+line('M48 107Q55 137 90 132',wood,8));
 icon(/^gametoy$/,path('M24 12H120V126Q117 153 89 155H24Z',steel)+path('M32 24H112V88H32Z',ink)+path('M42 34H102V77H42Z',lime)+flat('M50 65L66 45L77 58L95 41V69H50Z',green)+line('M40 113H70M55 98V128',ink,10)+disc(90,120,8,red)+disc(106,103,8,rose)+line('M64 143H82',gold,4),10);
 icon(/^hover hopper$/,line('M35 89L72 147L109 89M72 72V147',cream,4)+disc(36,66,31,sea)+disc(108,66,31,red)+disc(72,46,35,violet)+glint(61,35,14)+glint(26,62)+glint(115,60)+path('M62 134H82L86 154H58Z',tan));
 icon(/^sticky hand$/,path('M38 92L10 62Q7 46 22 49L41 66L27 28Q25 11 42 18L60 56L57 16Q60 3 73 11L80 56L91 22Q99 11 108 25L99 67L119 49Q137 46 134 62L103 105Q67 121 38 92Z',rose)+line('M76 106C130 164 27 119 54 158',rose,10)+glint(67,78,14),-10);
 icon(/^demon rattle$/,stalk+path('M25 65L15 12L49 36Q72 19 95 36L129 12L119 65L107 98L72 115L37 98Z',red)+flat('M29 47L63 60L52 73ZM115 47L81 60L92 73Z',cream)+line('M56 86H88M49 115H95',gold,7)+disc(72,42,8,ink),16);
 icon(/^whiskered nakurina$/,path('M19 84Q8 44 66 36Q118 31 132 67L88 101L72 144L39 126L49 104Z',sea)+disc(45,71,10,ink)+disc(78,59,9,ink)+disc(85,84,7,ink)+line('M43 78L7 63M41 84L6 89M91 85L134 101M91 79L138 78M44 122L73 136',cream,4),14);
 icon(/^keytar$/,path('M34 55L53 26L96 37V110L130 129L110 156L29 144Z',red)+path('M52 24H83V6H52ZM45 43H89V131H45Z',cream)+repeat(7,i=>line('M47 '+(54+i*11)+'H88',ink,3)+flat('M47 '+(51+i*11)+'h20v6h-20Z',ink))+disc(108,136,7,ink),38);
 icon(/hair dryer$/,path('M57 80H89L80 146H53Z',red)+path('M69 40L130 32V89L69 80Z',rose)+disc(52,59,44,red)+disc(52,59,30,ink)+repeat(6,i=>turn(i*60,line('M52 38V59',tan,4),52,59))+disc(52,59,8,steel)+path('M113 31H133V91H113Z',steel)+line('M67 107V122',cream,6),12);
 return rules;
})();
function provisionArt(label,type){
 if(type==='potion')return liquidArt('potion '+label);
 if(/\b(?:potion|elixir|philter|scroll(?! cases?\b)|amulet|ring of|wand of|staff of|cloak of|boots of|sword of|shield of)\b/.test(label))return;
 for(const [pattern,svg] of illustratedGoods)if(pattern.test(label))return svg;
 if(/\b(?:solvent|brew|whiskey|seawater|sea water|syrup|juice|rum|cocktail)\b/.test(label))return /rum|whiskey/.test(label)?bottles.wine:bottles.tonic;
 if(/\b(?:keys|keyring)\b/.test(label))return items[4][2];
 if(/\b(?:spheres?|starstone|jasper|wolfenite)\b/.test(label))return gem;
 if(/\b(?:vines?|bloom|twigs|shrub|seaweed|reeds?|herbs?|moss|sapwood|weed|scumweed|wychwood)\b/.test(label))return leaf;
 if(/\b(?:fishing net|webs?)\b/.test(label))return netArt;
 if(/\b(?:sweets|gum|sugarbombs?|spices?|melon|saffron)\b/.test(label))return supplies;
 if(/\b(?:purses|sacks)\b/.test(label))return bag;
 if(/\b(?:urn|urns|pots|caldron)\b/.test(label))return potArt;
 if(/\b(?:knife|knives)\b/.test(label))return daggerArt;
 if(/\b(?:knuckles|hand wraps)\b/.test(label))return gloveArt;
 if(/\b(?:headband|tiara)\b/.test(label))return circlet;
 if(/\b(?:papers|pass|permit)\b/.test(label))return inkArt;
 if(/\b(?:garb|camouflage)\b/.test(label))return cloak;
 if(type==='ingred'&&label==='amber')return art(path('M23 109L16 66 48 25 88 17 125 48 130 92 88 141 42 134Z','#b45822')+flat('M23 67L51 28 88 20 115 47 83 105 40 119Z','#f89c29')+flat('M36 62L59 33 84 28 53 69Z','#ffe398')+flat('M41 131L84 112 123 65 124 90 87 136Z','#d27a1c')+glint(102,39));
 if(type==='ingred'&&label==='bamboo')return art(path('M24 131L64 19 88 28 50 142Z','#799640')+path('M70 136L81 56 107 59 99 140Z','#477a50')+path('M37 89L64 98M50 53L76 62M78 91L102 94M74 119L100 122')+path('M76 68Q101 19 139 23Q120 56 76 68Z','#89c86c')+path('M43 85Q6 75 10 42Q40 56 43 85Z','#4d9c6b'));
 if(type==='ingred'){for(const [pattern,svg] of families)if(pattern.test(label))return svg;return dustArt;}
 if(/\bingredients?\b/.test(label))return dustArt;
}

// Inventory armour uses the same gilt edge and faceted shading as the other equipment.
const armourArt=(()=>{
 const steel='#577590',shine='#aec7cb',dark='#35435b',hide='#995035',tan='#d98443';
 const belt=path('M35 105Q72 116 109 105V118Q72 130 35 118Z','#643a2e')+path('M61 109H83V122H61Z',brass,cream,4);
 const coat=(body,shadow,trim='',sleeves='')=>art(sleeves+
  path('M23 30L53 15Q72 48 91 15L121 30Q100 62 111 77L104 104L115 138L72 155L29 138L40 104L33 77Q44 62 23 30Z',body)+
  flat('M72 32L91 17L118 31Q99 60 109 77L102 104L112 137L72 152Z',shadow)+
  path('M49 19Q72 71 95 19M72 44V106','none',gold,4)+trim+belt);
 const sleeve=colour=>path('M24 30L7 84L26 96L43 68H101L118 96L137 84L120 30Z',colour);
 const stud=(x,y,r=4)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+cream+'"/>';
 const studs=[58,77,96].map(y=>[47,63,81,97].map(x=>stud(x,y)).join('')).join('');
 const plates=path('M8 60L16 31L47 17L54 44L33 65ZM136 60L128 31L97 17L90 44L111 65Z',steel)+
  flat('M13 50L20 34L44 23L34 41ZM131 50L124 34L100 23L110 41Z',shine);
 const chain=[54,69,84].map(y=>path('M40 '+y+'q8 17 16 0q8 17 16 0q8 17 16 0q8 17 16 0','none',shine,5)).join('');
 const cuirass=path('M36 44L72 57L108 44L101 85L72 104L43 85Z',steel)+flat('M40 49L70 60V98L46 83Z',shine)+glint(53,64,11);
 const breastplate=art(
  path('M36 24L52 14Q72 28 92 14L108 24L105 46H39Z',dark)+
  path('M31 21L47 14Q50 35 72 39Q94 35 97 14L113 21Q102 42 126 63L109 102L105 116L115 139L72 155L29 139L39 116L35 102L18 63Q42 42 31 21Z',steel)+
  flat('M72 40L96 29L102 50L122 65L72 110Z','#799bad')+
  flat('M36 24L45 19Q47 36 72 41V109L23 65Q41 45 36 24Z','#bbd5d6')+
  flat('M27 65Q44 46 65 49L39 80Z','#ecf0da')+
  flat('M23 69L72 106L121 69L106 104L72 123L38 104Z',dark)+
  path('M22 64Q49 74 72 106Q95 74 122 64M72 40V106','none',gold,3)+
  path('M39 111L72 126L105 111L109 122L72 139L35 122Z',brass)+
  flat('M35 125L72 141V152L32 137Z',shine)+glint(47,55,12));
 const scales=[51,68,85].map(y=>[43,63,83].map(x=>path('M'+x+' '+y+'h20v10l-10 10 -10 -10Z',x===83?'#33636a':'#569e95',gold,2)).join('')).join('');
 const strips=path('M45 47L51 99M59 53L63 101M85 53L81 101M99 47L93 99','none',shine,8);
 const leaves=path('M72 106Q24 78 47 42Q70 52 72 98Q74 52 97 42Q120 78 72 106Z','#779248')+path('M72 102L48 49M72 102L96 49');
 const fur=path('M18 43L37 12L72 33L107 12L126 43L108 38L103 61L94 52L72 76L50 52L41 61L36 38Z','#e0bc90')+path('M42 20Q72 61 102 20L72 57Z','#613f39');
 const rings=[60,88].map(y=>[50,72,94].map(x=>'<circle cx="'+x+'" cy="'+y+'" r="9" fill="'+dark+'" stroke="'+shine+'" stroke-width="4"/>').join('')).join('');
 return [
  [/\bstudded leather\b/,coat('#aa5831','#763b2c',studs)],
  [/\bleather\b/,coat(tan,hide,path('M37 88L103 35L109 47L43 101Z','#693931')+stud(71,70))],
  [/\bpadded\b/,coat('#aa5760','#793649',path('M42 56L90 102M53 44L102 88M102 56L54 102M91 44L42 88','none','#ffc08e',3),sleeve('#803e4e'))],
  [/\bhide\b/,coat('#ab7045','#724631',fur)],
  [/\bchain shirt\b/,coat(steel,dark,chain)],
  [/\bchain mail\b/,coat(steel,dark,chain+path('M49 126L72 136L95 126'),sleeve(dark))],
  [/\bring mail\b/,coat(hide,'#5d3c3c',rings,sleeve(hide))],
  [/\bscale mail\b/,coat('#376a71','#245162',scales)],
  [/\bbreastplate\b/,breastplate],
  [/\bhalf plate\b/,coat(dark,'#29324a',cuirass+plates)],
  [/\bsplint\b/,coat(hide,'#683c39',strips+plates)],
  [/\bplate\b/,coat(steel,dark,cuirass+plates+path('M37 126L72 141L107 126','none',shine,7),sleeve(steel))],
  [/\bbark\b/,coat('#b56b3b','#643b2e',leaves)],
  [/\bscumweed\b/,coat('#52775e','#2e514b',leaves,sleeve('#427c67'))],
  [/\bdivers\b/,coat('#3b777d','#224c52',plates+path('M46 41Q72 6 98 41L104 72Q72 112 40 72Z',brass)+'<circle cx="72" cy="57" r="21" fill="#26596a" stroke="'+cream+'" stroke-width="4"/>'+glint(62,50),sleeve(brass))],
  [/\bsurvival mantle\b/,coat('#685787',dark,fur+glint(72,82,16),sleeve('#54496d'))],
  [/\bpot lid\b/,art('<circle cx="72" cy="84" r="62" fill="'+steel+'" stroke="'+gold+'" stroke-width="4"/><circle cx="72" cy="84" r="51" fill="'+shine+'" stroke="'+dark+'" stroke-width="4"/>'+path('M50 94V74H94V94','none',dark,9)+glint(45,52,13),-25)]
 ];
})();
// Bare fist, thumb folded across the fingers, wrist wrapped in cloth.
const fistArt=(()=>{
const skin='#efb074',shade='#cb784a',line='#89452e',wrap='#f3dcae',wrapShade='#c99a62',band='#8f2f45';
const finger=(x,y,w,h)=>path('M'+x+' '+(y+h)+'V'+(y+w/2)+'A'+(w/2)+' '+(w/2)+' 0 0 1 '+(x+w)+' '+(y+w/2)+'V'+(y+h)+'Z',skin)+
 flat('M'+(x+5)+' '+(y+w/2+2)+'Q'+(x+5)+' '+(y+5)+' '+(x+w/2)+' '+(y+4)+'Q'+(x+9)+' '+(y+9)+' '+(x+9)+' '+(y+w/2+6)+'Z','#ffd8a4');
return art(
 // wrist wrap
 path('M44 112H102V152H44Z',wrap)+
 path('M46 124L100 116M46 138L100 130M46 150L86 144','none',wrapShade,4)+
 path('M44 112H102V152H44Z','none')+
 path('M100 128L120 140L112 148L98 140Z',band)+
 // back of hand
 path('M28 70H118V98Q118 118 98 118H48Q28 118 28 98Z',skin)+
 flat('M30 100Q30 116 48 116H98Q116 116 116 100Z',shade)+
 // knuckle row
 finger(30,40,24,44)+finger(53,32,24,52)+finger(76,34,24,50)+finger(99,44,20,40)+
 path('M30 84V64A12 12 0 0 1 54 64V84M53 84V44A12 12 0 0 1 77 44V84M76 84V46A12 12 0 0 1 100 46V84M99 84V54A10 10 0 0 1 119 54V84','none')+
 // folded thumb across the fingers
 path('M34 76Q14 78 16 96Q18 112 36 112L44 100Z',skin)+flat('M18 98Q20 110 36 110L42 102Z',shade)+
 path('M24 98Q18 80 34 76H80Q97 77 96 89Q95 102 80 102H40Q30 104 24 98Z',skin)+
 flat('M28 96Q34 99 42 97H80Q90 97 93 90Q90 95 80 95H40Q32 96 28 96Z',shade)+
 path('M80 81Q86 82 86 88','none',line,3)+
 path('M24 98Q18 80 34 76H80Q97 77 96 89Q95 102 80 102H40Q30 104 24 98Z','none')+
 // impact flash
 path('M42 22L46 10M68 16V4M94 20L100 9M120 34L130 27','none',gold,5)+
 glint(124,60,9)+glint(22,48,7),-10);
})();
// Species natural weapons: claws/talons, bites/fangs, horns/gores/tusks.
const bone='#f4e8cc',boneShade='#d4bd8f',boneLine='#a8875a';
// Broad knuckles and three swept talons stay separate at phone size.
const clawArt=art(
 path('M12 74L18 42L35 45L48 22L56 34L78 12L84 30L107 22L128 41L129 69L101 100L48 104Z','#854331')+
 flat('M21 62L31 47L39 55L53 37L58 45L76 23L76 43L98 32L111 37L87 63L54 76Z','#d87b3d')+
 [[10,57,0.93],[52,44,1.06],[99,55,0.91]].map(([x,y,k])=>
  '<g transform="translate('+x+' '+y+') scale('+k+')">'+
  path('M1 16Q5 -2 22 0Q41 1 41 25L38 38L5 40Z','#b45c32')+
  flat('M5 21Q9 5 22 5L29 10L18 11Z','#f5ae56')+
  path('M5 34Q19 20 38 31Q37 75 2 105Q17 64 5 34Z',bone,'#632e2c',4)+
  flat('M32 33Q34 58 9 93Q23 63 21 34Z',boneShade)+
  flat('M9 35Q15 30 21 31L17 61Z','#fffbea')+'</g>'
 ).join(''),17);
// The empty space between the two arches keeps the bite readable at small sizes.
function biteArt(vampire){
 const tooth=(d,shade)=>path(d,'#fff8e6','#714533',2.6)+flat(shade,boneShade);
 if(!vampire){
  const arch=tooth('M71 51L52 51Q45 19 59 17Q69 16 71 51Z','M53 48L53 29L59 45L68 49Z')+
   tooth('M48 45Q41 51 44 66Q21 54 28 19Q32 9 47 20Z','M31 23Q31 44 41 61Q29 50 31 23Z')+
   tooth('M23 18L25 45Q15 63 20 87Q-2 62 3 30Q6 9 23 18Z','M7 30Q4 49 17 79Q11 60 15 53Q8 47 7 30Z')+
   tooth('M71 127Q74 159 61 155Q51 151 53 127Z','M56 130L61 150L68 151L61 153Z')+
   tooth('M50 125Q51 151 42 152Q30 153 31 124Z','M34 128L39 147L46 146L41 150Z')+
   tooth('M27 149Q8 161 9 137Q10 116 26 105Q23 124 29 129Z','M13 137Q13 122 23 111L17 133L19 151Z');
  return art(arch+'<g transform="translate(144 0) scale(-1 1)">'+arch+'</g>');
 }
 const half=
  tooth('M72 44Q62 48 53 42Q52 17 63 9Q72 18 72 44Z','M55 41Q54 23 62 14L60 37L70 43Z')+
  tooth('M53 43L47 51L36 46Q33 25 42 14Q52 21 53 43Z','M39 45Q35 29 42 18L43 41L50 44L47 48Z')+
  tooth('M18 55Q17 36 27 20Q37 34 36 51L39 97Q25 67 18 55Z',
   'M21 54L26 28Q24 51 37 88Z')+
  tooth('M17 54L16 67Q5 64 10 41Q16 42 17 54Z','M11 49L14 64L10 60Z')+
  path('M4 55Q12 60 8 72Q0 67 4 55Z',bone,boneLine,1.5)+
  tooth('M72 132L72 152L66 159Q57 154 59 133Z','M62 137L69 156L64 154L61 147Z')+
  tooth('M59 133L55 155Q45 151 45 129Q53 126 59 133Z','M47 133L54 151L49 147Z')+
  tooth('M44 128L42 153Q30 149 30 131Q31 116 44 102Q41 118 44 128Z','M33 132Q33 119 41 110Q35 126 40 149Z')+
  path('M30 121L26 141Q16 131 18 113L26 114Z',bone,boneLine,1.8)+
  path('M18 113L14 129Q5 123 10 101Z',bone,boneLine,1.8);
 return art(half+'<g transform="translate(144 0) scale(-1 1)">'+half+'</g>'+
  path('M105 90Q95 104 95 110A10 10 0 0 0 115 110Q115 104 105 90Z','#c92842','#f56b42',2)+flat('M99 110L105 99L102 114Z','#ffc39a'),-9);
}
const fangArt=biteArt(false),vampireArt=biteArt(true);
const hoofArt=art(
 path('M34 18H103L109 55L126 87L108 126L28 110Z','#864834')+
 flat('M41 22H76L72 57L56 82L31 88Z','#c67d46')+
 path('M29 58L53 72L77 60L98 70L109 57L131 118Q86 155 10 130L16 94Z','#454353')+
 flat('M32 70L53 81L74 70L60 129L20 120Z','#77788b')+
 path('M10 122Q76 143 130 110L135 124Q82 160 8 136Z','#c3d5d4'),12);
const goreArt=art(
 path('M40 138Q18 88 50 50Q78 16 122 22Q88 34 76 62Q60 98 74 138Z',bone)+
 flat('M64 132Q54 98 70 62Q82 38 110 26Q84 40 74 66Q62 98 72 134Z',boneShade)+
 path('M40 118Q56 114 70 120M40 98Q54 92 68 98M48 78Q60 72 72 78M62 58Q72 50 82 56','none',boneLine,4)+
 path('M34 134H80V152H34Z',brass)+path('M40 143H74','none','#ffcc69',4)+glint(112,52,9)+glint(30,64,7),-6);
function naturalArt(name){
 const n=String(name||'').toLowerCase();
 if(/\b(?:hooves|hoofs?|stomp)\b/.test(n))return hoofArt;
 if(/\b(?:bite|bites|biting|fangs?|jaws?|teeth|maw|beak)\b/.test(n))return /\bvampir(?:e|ic)\b/.test(n)?vampireArt:fangArt;
 if(/\b(?:horns?|gore|ram|antlers?|tusks?|headbutt)\b/.test(n))return goreArt;
 return clawArt;
}
const alchemyPouch=art(
 path('M24 28L55 38L83 20L113 36L96 64Q146 117 111 143Q72 163 26 143Q0 121 43 65Z','#915236')+
 flat('M28 132Q12 114 47 67L62 67Q43 94 54 144Z','#c5844d')+
 path('M34 56H105L100 69H39Z',brass)+path('M60 82H83V100L100 125Q103 135 94 135H49Q40 135 44 125L60 100Z','#225263')+
 flat('M56 113H87L97 130H47Z',mint)+path('M55 80H88V88H55Z',cream)+
 path('M99 64Q123 79 123 109M94 62Q134 52 122 78Q109 81 94 62','none',gold,5),-6);
const honeyJar=art(path('M40 43H104Q105 56 121 72Q136 104 110 146Q72 158 34 146Q8 104 23 72Q39 56 40 43Z','#a74e21')+
 flat('M26 84Q74 67 118 84Q122 115 105 139Q72 147 39 139Q23 116 26 84Z','#e89427')+
 path('M33 22H111V42H33Z',brass)+path('M36 42H109L121 67Q109 75 103 67V94Q94 106 89 94V69Q76 78 62 68Q48 81 25 67Z','#ffc047')+
 path('M38 94Q38 111 45 122','none',cream,7)+path('M34 17H110V29H34Z','#724934'),-9);
// Small silhouettes shared by the inventory, ingredient picker and brewing circle.
function reagentArt(name){
 const n=name.toLowerCase();
 const stroke=(d,c=cream,w=5)=>path(d,'none',c,w);
 const green='#549957',lime='#b7dc71',pink='#ee819c',sky='#5bc6e6',purple='#935abc';
 const twig=(c,angle)=>art(stroke('M65 149Q85 85 70 28',gold,7)+
  path('M71 68Q31 32 72 9Q112 34 71 68Z',c)+
  path('M74 98Q20 102 14 47Q68 49 74 98Z',green)+
  path('M72 123Q79 66 132 70Q125 122 72 123Z',c),angle);
 if(/slime|sea foam|earwax|snap vine sap|raka paste|yugi sap/.test(n)){
  const c=n.includes('orange')?'#e78038':/yellow|wax/.test(n)?'#f1c444':n.includes('corrupted')?purple:n.includes('foam')?sky:n.includes('sap')?brass:mint;
  return art(path('M12 115C47 104 20 48 62 36Q99 24 104 72Q111 107 134 113Q144 135 97 138Q68 155 33 134Q4 140 12 115Z',c)+disc(46,21,10,c)+disc(102,38,6,c)+stroke('M49 87Q49 59 67 54',cream,8));
 }
 if(/root|ube$|living spud/.test(n)){
  const c=n.includes('shadow')||n==='ube'?purple:n.includes('spirit')?sky:n.includes('golden')?'#ffb82e':n.includes('dragon')?red:'#bf7535';
  return art(path('M73 67Q11 66 16 21Q58 18 73 67Q73 10 125 15Q126 61 73 67Z',lime)+path('M60 59C8 78 63 105 17 139Q60 138 73 106L93 151Q113 119 98 96Q142 70 84 60Z',c)+stroke('M50 85L70 80M81 97L94 91',cream,4),14);
 }
 if(n==='spring')return art([0,1,2,3].map(i=>'<g transform="translate(0 '+i*29+')">'+stroke('M34 59C-9 30 106 3 121 35C130 63 32 47 29 82',gold,13)+stroke('M34 59C-9 30 106 3 121 35C130 63 32 47 29 82',blue,7)+'</g>').join(''),16);
 if(/plumage|hair from/.test(n))return provisionArt('feather','ingred');
 if(/fish folk tooth|boar tusk|dragon fang|drake fang/.test(n))return art(path('M41 21L93 22Q145 110 20 150Q86 98 41 21Z',cream)+flat('M86 33Q127 92 50 132Q102 80 73 36Z','#deac73')+path('M31 20L90 10L104 40L44 53Z',n==='boar tusk'?brass:green),12);
 if(/willow|mournshade|sleeping merchant|varrow/.test(n))return art(stroke('M74 72Q83 132 19 142',lime,7)+path('M64 132Q80 86 130 111Q115 148 64 132Z',green)+[0,60,120,180,240,300].map(a=>'<g transform="rotate('+a+' 72 63)">'+path('M72 63Q30 22 72 7Q114 22 72 63Z',n.includes('peeping')?pink:n==='mournshade'?purple:cream)+'</g>').join('')+disc(72,63,18,n.includes('peeping')?ink:brass)+disc(66,58,5,cream,'none'));
 if(/jack-o|scalefruit rind/.test(n))return art(path('M56 62L82 17L99 23L76 60Z',green)+[39,104,72].map(x=>'<ellipse cx="'+x+'" cy="94" rx="31" ry="49" fill="#de7432" stroke="'+gold+'" stroke-width="4"/>').join(''));
 if(n==='jumping bonfire')return art(path('M39 146Q-5 110 36 65L49 88Q83 61 67 7Q116 39 103 86L121 66Q144 149 73 155Z',red)+flat('M68 152Q37 128 62 108L75 119L88 77Q114 128 68 152Z','#ffbd44'));
 if(/clay snake|ribbon rot|petrified alligator/.test(n))return art(path('M22 34L85 12Q160 92 21 152Q98 88 22 34Z',n.includes('petrified')?iron:brass)+stroke('M53 71L107 51M64 99L104 83M49 48L96 29',gold,5));
 if(/pok pok flakes|spice/.test(n))return art(path('M29 65H114L129 140H16Z',brass)+path('M18 62L121 62L113 88H27Z',gold)+[33,66,104].map((x,i)=>disc(x,38+i*7,13,red)).join(''));
 if(/shoots?|marsilea stems|mugwort|mellowort|nobblewort|wild mint|wispweed/.test(n))return twig(n==='wispweed'?sky:n.startsWith('mature')?green:n==='wild mint'?mint:lime,n==='wild mint'?-19:15);
 if(/marsilea leaves/.test(n))return art(stroke('M72 80Q48 144 100 153',lime,7)+[0,90,180,270].map(a=>'<g transform="rotate('+a+' 72 75)">'+path('M72 72Q18 22 72 19Q125 23 72 72Z',a%180?green:lime)+'</g>').join(''),15);
 if(/reed|mergrass|seaweed|tangle weed/.test(n))return art(path('M65 148Q18 115 25 42Q61 78 65 148Z',green)+path('M77 148Q86 70 128 57L91 148Z',lime)+stroke('M72 147V45',lime,7)+path('M61 66V22Q72 4 83 22V66Q72 85 61 66Z',brass),10);
 if(/moss|scumweed/.test(n))return art(path('M13 107L51 71L120 80L135 128L101 147H38Z','#566477')+path('M10 109Q4 72 33 68Q38 23 71 41Q110 17 113 63Q143 69 130 106L117 97V124Q105 141 98 119V94L71 108L45 95L34 119Z',green)+flat('M20 86Q39 46 54 64Q73 34 100 57L80 63L61 84L47 76Z',lime));
 if(/bark|sapwood|wychwood|twigs|black cinnamon/.test(n))return art(path('M27 137V30L95 12V124L47 151Z','#80412c')+path('M47 151V42L95 12L112 35V126Z',brass)+path('M27 30L47 42L94 13L71 10Z',gold)+stroke('M60 119L65 79L85 51M94 81L80 108V123',cream,4),24);
 if(/heartwood seed|tree nut|truffle/.test(n))return art(path('M73 61Q125 43 122 99Q115 140 72 154Q23 135 21 91Q30 44 73 61Z','#995334')+path('M73 70Q13 70 19 24Q68 20 73 70ZM73 64Q71 17 125 10Q123 61 73 64Z',lime)+stroke('M44 89Q44 110 62 125',gold,7));
 if(n==='blood thorn')return art(path('M26 149Q52 90 16 42L65 47L119 13Q123 106 26 149Z','#9a263f')+flat('M36 57L70 61L107 32Q88 86 53 107Z',red)+stroke('M69 62L95 44'));
 if(/vampire.s claws/.test(n))return art([0,1,2].map(i=>'<g transform="translate('+i*34+' '+(i===1?0:14)+')">'+path('M9 27L39 14Q84 78 19 139Q40 83 9 27Z',cream)+flat('M9 27L39 14L53 46L23 55Z',red)+'</g>').join(''));
 if(/scale$|molted lizard/.test(n))return art(path('M72 12Q188 62 72 154Q-44 62 72 12Z','#236473')+flat('M72 18Q129 51 72 139Q12 58 72 18Z',mint)+stroke('M26 60L72 94L118 60M39 104L72 125L105 104',gold,4),16);
 if(/pearl|sunstone/.test(n)){
  const c=n==='black pearl'?ink:n==='sunstone'?'#ec782a':'#b0a5e4';
  return art(disc(72,83,58,c)+stroke('M32 80Q35 45 70 43',cream,10)+disc(92,112,7,cream,'none'));
 }
 if(/deep salt|phoenix ash|forge slag|coal from|rubble|powder/.test(n)){
  const c=/ash|coal|slag/.test(n)?'#625268':n==='deep salt'?'#a7d7ed':'#da905b';
  return art(path('M9 130L25 85L54 75L77 41L117 90L135 131Z',c)+stroke('M25 85L55 116L73 82L93 113L116 91',cream,4)+disc(38,49,8,c)+disc(108,30,6,n==='phoenix ash'?red:c));
 }
 if(/quartz|lode crystal|oporion glass|starstone/.test(n))return art(path('M49 145L11 79L23 49L54 70L73 138Z',blue)+path('M53 145L41 42L78 7L103 46L84 145Z',n==='lode crystal'?iron:purple)+path('M84 145L96 92L131 60L133 105L110 145Z',sky)+stroke('M42 42L74 61L102 46M74 61L69 135'));
 if(/ghost sap|dew|tears of|spring water|seawater|sea water|bloodbonded|bottled lightning|lantern oil|essence of|frozen breath|fizzing green|ink$/.test(n)){
  const c=/blood/.test(n)?red:/ink/.test(n)?ink:/dew|frozen/.test(n)?sky:/sap|tears/.test(n)?'#bea6de':/oil|lightning/.test(n)?'#efb137':/corrupted|omen/.test(n)?purple:mint;
  return art(path('M56 36L51 13H93L88 36Z',brass)+path('M48 31H96V48H88V65C146 110 119 153 72 153S-2 110 56 65V48H48Z','#385568')+flat('M31 105Q49 86 72 100T113 103Q117 145 72 145Q27 145 31 105Z',c)+stroke('M42 98L59 78M51 45H93',cream,6)+(/lightning/.test(n)?flat('M86 63L55 107H73L61 133L96 91H79Z',cream):''),-12);
 }
 if(/thistle|night orchid|storm blossom|windbloom|dawn petal|sunrise petal/.test(n)){
  const c=/storm|frost|wind/.test(n)?sky:/petal/.test(n)?'#ff9851':purple;
  return art(stroke('M73 148L72 80',lime,7)+path('M72 136Q24 144 13 98Q56 98 72 136Z',green)+path('M72 98Q20 90 23 27L52 45L72 9L92 45L121 27Q122 86 72 98Z',c)+path('M72 99L51 55L72 71L94 55Z',cream),17);
 }
 if(/mistcap|shadecap|sun shroom|bolete|hand of eryo|queen.s dilemma/.test(n))return art(path('M60 69L40 139Q75 160 104 139L83 68Z',cream)+path('M10 83Q24 10 73 16Q120 16 134 83Q75 103 10 83Z',n==='mistcap'?sky:n==='shadecap'?purple:n.includes('queen')?red:n.includes('eryo')?pink:brass)+disc(51,51,10,cream)+disc(88,63,7,cream),-11);
 if(/golden apple|pyramid melon|kojobi fruit/.test(n))return art(stroke('M72 60L82 20',brass,9)+path('M73 46Q21 52 23 10Q61 8 73 46Z',green)+path('M72 58C-23 11 16 175 72 142C125 171 166 14 72 58Z',n==='golden apple'?'#eca52b':green)+stroke('M35 88Q35 65 52 67',cream,8));
 if(/origami crane/.test(n))return art(path('M10 41L27 25L62 91L130 33L92 120L53 140L22 40Z',cream)+path('M54 116L12 77L115 103L76 117Z',pink)+path('M73 112L52 15L99 89Z','#91c0df'));
 if(/snail|monkey.s coil|narutomaki/.test(n))return art(path('M19 138Q11 123 83 114L123 80Q151 130 111 139Z',mint)+disc(63,84,51,brass)+stroke('M70 130C-2 111 41 33 82 63C117 97 53 117 54 90Q54 74 69 83',gold,8));
 if(/leech|glow worm|noodle eel/.test(n))return art(stroke('M99 29C1 20 31 90 76 85S132 149 33 134',gold,27)+stroke('M99 29C1 20 31 90 76 85S132 149 33 134',n.includes('leech')?plum:mint,20)+disc(100,30,15,green)+disc(105,25,4,ink,'none'));
 if(/bottle cap|vinyl record|dorrin plate/.test(n))return art(disc(72,84,59,n==='vinyl record'?ink:red)+disc(72,84,44,'none')+disc(72,84,20,mint)+disc(72,84,6,cream));
 if(/flash paper|confetti/.test(n))return art(path('M21 20H116L123 128L12 144Z',cream)+path('M81 18L56 81H76L51 125L106 64H80L100 18Z',red),14);
 if(/rust crab/.test(n))return art(stroke('M40 91L18 53M104 91L126 53M44 104L13 128M99 104L131 128M45 120L32 147M99 120L112 147',gold,8)+path('M34 77Q-1 69 12 17L26 44L46 28Q59 68 34 77ZM110 77Q145 69 132 17L118 44L98 28Q85 68 110 77Z',red)+path('M24 100Q72 42 120 100Q81 166 24 100Z',red)+disc(56,91,6,ink)+disc(88,91,6,ink));
}
function picture(key,name='',type='',baseItem){
 // Foraged items are ordinary custom inventory rows. Match their bench art.
 const ingredient=undefined;
 if(type==='Ingred'||ingredient&&key==='custom-item'){
  const specific=reagentArt(name);
  if(specific)return specific;
 }
 if(ingredient&&(key==='custom-item'||type==='Ingred')){
  if(ingredient==='honey')return honeyJar;
  if(['herb','leaf','sprig','moss','seed'].includes(ingredient))return leaf;
  if(['crystal','pearl'].includes(ingredient))return gem;
  if(['vial','ash'].includes(ingredient))return bottles.tonic;
  if(ingredient==='wood')return provisionArt('sapwood','ingred');
  if(ingredient==='scale')return provisionArt('shell','ingred');
  return provisionArt(ingredient,'ingred')||liquidArt(ingredient)||leaf;
 }
 if(name==='Alchemy Pouch')return alchemyPouch;
 if(key==='custom-item')return customTag;
 if(key==='unarmed-strike')return fistArt;
 if(key==='natural-weapon')return naturalArt(name);
 const label=String(name||'').toLowerCase().replace(/[_-]/g,' ').trim();
 const armourKey=/^(?:light|medium|heavy|generic)[-:]armor$/i.test(key)||type==='armor';
 if((key==='shield'||type==='shield')&&label!=='pot lid')return shield;
 if(armourKey||/\b(?:armou?r|chain shirt|chain mail|ring mail|scale mail|breastplate|half plate|studded leather|pot lid|survival mantle)\b/.test(label)&&!/\b(?:potion|oil|scroll|book|kit|tool|smith|polish)\b/.test(label)){
  const suit=armourArt.find(([pattern])=>pattern.test(label));
  if(suit)return suit[1];
 }
 const themed=gunslingerPicture(label);if(themed)return themed;
 if(baseItem&&typeof baseItem==='string'){
  const baseName=baseItem.split('|')[0].replace(/[\[\]]/g,'').split(/_(?:weapon|armor|item)_/).pop().split('/').pop();
  const inherited=picture('generic:item',baseName,armourKey?'armor':'');
  if(inherited)return inherited;
 }
 const base=String(key||'').toLowerCase().replace(/[_-]/g,' ');
 const text=base+' '+label;
 if(/\bscrolls?\b(?! cases?\b)/.test(label))return items[0][2];
 const typeKey=String(type).toLowerCase();
 if(typeKey!=='potion'&&typeKey!=='ingred'){
  const curio=curiosArt.get(label.replace(/^(ball bearings) \(.+\)$/,'$1'));if(curio)return curio;
 }
 const goods=provisionArt(label,typeKey);if(goods)return goods;
 const liquid=liquidArt(label);if(liquid)return liquid;
 if(!/\b(?:bullets?|shells?|ammo|ammunition|needles?)\b/.test(label)&&gunslingerArt.has(base))return gunslingerArt.get(base);
 for(const [pattern,svg] of variants)if(pattern.test(base))return svg;
 if(!base||/^(?:instrument|generic:item|generic:weapon|wondrous)$/.test(base)){
  for(const [pattern,svg] of variants)if(pattern.test(label))return svg;
 }
 if(/\bholy water\b/.test(label))return water;
 if(/\b(?:adventurer|priest|burglar|diplomat|explorer|scholar|entertainer|dungeoneer|monster hunter).*pack\b/.test(label))return pack;
 if(/\btinderbox\b/.test(label))return tinder;
 if(/\brobes?\b/.test(label))return robe;
 if(/\b(?:blanket|bedroll)\b/.test(text))return blanket;
 if(/\blamps?\b/.test(text))return provisionArt('lamp');
 if(/\blantern\b/.test(text))return lamp;
 if(/\brations?\b/.test(text))return supplies;
 if(/\brope\b/.test(text))return rope;
 if(/\btent\b/.test(text))return tent;
 if(/\b(?:herbs?|mistletoe)\b/.test(text))return leaf;
 if(/\bhourglass\b/.test(text))return hourglass;
 if(/\bmap\b/.test(text))return map;
 if(/\b(?:circlet|crown)\b/.test(text))return circlet;
 if(/\bhealer.*kit\b/.test(text))return kit;
 if(/\bbarrel\b/.test(text))return barrel;
 if(/\bcandle\b/.test(text))return candle;
 if(/\b(potion|elixir|flask|vial)\b/.test(text))return liquidArt(text)||bottles.vial;
 if(/\bscroll\b/.test(text))return items[0][2];
 if(/\bring\b/.test(text))return items[1][2];
 if(/\b(?:axe|battleaxe|greataxe|handaxe|pickaxe)\b/.test(text))return axe;
 if(/hammer|maul/.test(text))return hammer;
 if(/mace|morningstar/.test(text))return mace;
 if(/spear|pike|javelin/.test(text))return spear;
 if(/longbow|shortbow|\bbow\b/.test(text))return bow;
 if(/boots/.test(text))return boots;
 if(/cloak|cape/.test(text))return cloak;
 if(/helmet|\bhelm\b/.test(text))return hat;
 if(/chest/.test(text))return box;
 if(/sword|dagger|rapier|scimitar|starfall/.test(text))return items[2][2];
 if(/\bkey\b/.test(text))return items[4][2];
 if(/book|journal|tome/.test(text))return items[5][2];
 if(/shield|buckler/.test(text))return shield;
 if(/armor|armour|chain mail|breastplate/.test(text))return chest;
 if(/backpack|pouch|\bbag\b|sack/.test(text))return bag;
 if(/amulet|necklace|holy symbol|pendant/.test(text))return amulet;
 if(/wand|\brod\b|\bstaff\b/.test(text))return wand;
 if(/\bgem|ruby|diamond|sapphire|crystal/.test(text))return gem;
 if(/\bcoins?\b/.test(text))return coin;
 if(/torch/.test(text))return torch;
 for(const [pattern,svg] of families)if(pattern.test(label))return svg;
 for(const [pattern,svg] of families)if(pattern.test(text))return svg;
}
const byType={armor:chest,wand,rod:wand,ring:items[1][2],scf:orbArt,'spellcasting focus':orbArt,instrument:lyre,tool:toolArt,a:quiverArt,ammunition:quiverArt,weapon:items[2][2]};
/** The picture for an item. Anything without its own gets one for its type, then a parcel. */
export function itemPicture(name,type='',base=''){
 return picture('',name,type,base)||byType[String(type).toLowerCase()]||parcel;
}
