<script lang="ts" module>
  const paintings = {
    departure: ['Thomas Cole', 'The Departure', '1837', '38%'],
    return: ['Thomas Cole', 'The Return', '1837', '45%'],
    'architects-dream': ['Thomas Cole', 'The Architect’s Dream', '1840', '42%'],
    'empire-destruction': ['Thomas Cole', 'The Course of Empire: Destruction', '1836', '45%'],
    'empire-arcadia': ['Thomas Cole', 'The Arcadian State', '1836', '50%'],
    twilight: ['Frederic Edwin Church', 'Twilight in the Wilderness', '1860', '55%'],
    sierra: ['Albert Bierstadt', 'Among the Sierra Nevada', '1868', '50%'],
    'pine-forest': ['Ivan Shishkin', 'Morning in a Pine Forest', '1889', '50%']
  };
  export type PaintingKey = keyof typeof paintings;
  export const galleries:Record<string,PaintingKey> = {
    character:'departure',location:'sierra',lore:'architects-dream',session:'return',event:'empire-destruction',
    creature:'pine-forest',faction:'empire-arcadia',quest:'twilight',item:'architects-dream'
  };
</script>

<script lang="ts">
  let { painting, custom = '' }:{ painting:PaintingKey; custom?:string } = $props();
  const work = $derived(paintings[painting]);
</script>

<div class="painting" title={custom ? 'Campaign artwork' : work[0]+' · '+work[1]+', '+work[2]}>
  <div class="landscape" style:background-image={'url("'+(custom || '/art/'+painting+'.jpg')+'")'} style:background-position={'center '+(custom?'center':work[3])}></div>
</div>

<style>
  .painting { position:absolute; inset:0; overflow:hidden; background:var(--binding); z-index:-1; }
  .landscape { position:absolute; inset:0; background-size:cover; }
  .painting::after { content:""; position:absolute; inset:0; background:linear-gradient(90deg,#20120ad9,#25130b52 60%,#21100512),linear-gradient(0deg,#170b065e,transparent 65%); outline:1px solid #f8d2977a; outline-offset:-6px; }
</style>
