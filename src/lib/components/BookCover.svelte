<script lang="ts">
  // A creation as a book, with its picture over the whole front. A campaign is a thick
  // leather volume, a mini adventure a slimmer one, and a one-shot a stitched booklet.
  // With `change` set, the words and the picture can be dragged into place.
  import {kindName,type Kind,type Leather} from '../books';
  import {fontOf,PLAIN_COVER,smallFontOf,titleShare,type CoverDesign} from '../coverDesign';
  let {title,kind,leather,picture='',note='',design=PLAIN_COVER,scale=1,change,done}:{
    title:string;kind:Kind;leather:Leather;picture?:string;
    /** Shown in place of the small line. */
    note?:string;design?:CoverDesign;scale?:number;
    change?:(part:Partial<CoverDesign>)=>void;done?:()=>void;
  }=$props();
  const words=$derived(design.text.trim()||title);
  const small=$derived(note||(design.showSmall?design.small.trim()||kindName(kind):''));
  let area=$state<HTMLElement>(),block=$state<HTMLElement>();

  const near=(n:number,to:number)=>Math.abs(n-to)<3?to:n;
  const within=(n:number)=>Math.round(Math.max(0,Math.min(100,n))*10)/10;
  function drag(e:PointerEvent,what:'words'|'picture'){
    if(!change||e.button!==0||!area)return;
    e.preventDefault();e.stopPropagation();
    const el=e.currentTarget as HTMLElement,at={x:e.clientX,y:e.clientY},from=$state.snapshot(design);
    const box=area.getBoundingClientRect(),own=block?.getBoundingClientRect();
    el.focus({preventScroll:true});
    el.setPointerCapture(e.pointerId);
    el.onpointermove=ev=>{
      const dx=ev.clientX-at.x,dy=ev.clientY-at.y;
      if(what==='picture')return change({px:within(from.px-dx/box.width*100),py:within(from.py-dy/box.height*100)});
      const roomX=box.width-(own?.width??0),roomY=box.height-(own?.height??0);
      change({x:roomX>4?near(within(from.x+dx/roomX*100),50):from.x,y:roomY>4?near(within(from.y+dy/roomY*100),50):from.y});
    };
    el.onpointerup=el.onpointercancel=()=>{el.onpointermove=el.onpointerup=el.onpointercancel=null;done?.()};
  }
  function nudge(e:KeyboardEvent){
    const step={ArrowLeft:[-2,0],ArrowRight:[2,0],ArrowUp:[0,-2],ArrowDown:[0,2]}[e.key];
    if(!change||!step)return;
    e.preventDefault();
    change({x:within(design.x+step[0]),y:within(design.y+step[1])});
    done?.();
  }
</script>

<span class="book {kind}" class:editing={!!change} style:--leather={'var(--leather-'+leather+')'} style:--s={scale}>
  <span class="cover">
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <span class="front" onpointerdown={change&&(e=>drag(e,'picture'))}>
      {#if picture}<img src={picture} alt="" draggable="false" style:object-position={design.px+'% '+design.py+'%'} style:transform={'scale('+design.zoom/100+')'} style:transform-origin={design.px+'% '+design.py+'%'}/>{/if}
      {#if design.dim}<span class="dim" style:opacity={design.dim/100}></span>{/if}
      {#if design.behind==='shade'&&(design.showText||small)}<span class="shade" style:--at={design.y+'%'} style:--behind={design.behindColor||undefined}></span>{/if}
      <span class="area" class:wide={design.behind==='band'} bind:this={area}>
        {#if design.showText&&words||small}
          <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
          <span class="words {design.behind}" bind:this={block} onpointerdown={change&&(e=>drag(e,'words'))} onkeydown={change&&nudge}
            tabindex={change?0:undefined} role={change?'group':undefined} aria-label={change?'Cover words. Drag, or use the arrow keys, to move them.':undefined}
            style:left={design.behind==='band'?'0':design.x+'%'} style:top={design.y+'%'} style:translate={(design.behind==='band'?0:-design.x)+'% '+-design.y+'%'}
            style:text-align={design.align} style:color={design.color} style:font-family={fontOf(design)}
            style:--behind={design.behindColor||undefined}>
            {#if design.showText&&words}<span class="name" style:--share={titleShare(words,design)*design.size/100} style:font-weight={design.bold?700:400} style:font-style={design.italic?'italic':'normal'}
              style:text-transform={design.caps?'uppercase':'none'} style:letter-spacing={design.spacing/100+'em'} style:line-height={design.line/100}>{words}</span>{/if}
            {#if small}<span class="kind" style:font-family={smallFontOf(design)} style:--share={.066*design.smallSize/100}>{small}</span>{/if}
          </span>
        {/if}
      </span>
      {#if design.border!=='none'}<span class="border {design.border}" style:color={design.behind==='plate'?'var(--on-art)':design.color}></span>{/if}
    </span>
  </span>
</span>

<style>
  .book{--w:calc(176px*var(--s));--pages:calc(11px*var(--s));--spine:calc(13px*var(--s));position:relative;display:block;width:calc(var(--w) + var(--pages));height:calc(var(--w)*1.42);padding-right:var(--pages)}
  .adventure{--w:calc(160px*var(--s));--pages:calc(6px*var(--s));--spine:calc(10px*var(--s))}
  .oneshot{--w:calc(146px*var(--s));--pages:calc(2px*var(--s));--spine:calc(10px*var(--s))}
  /* The page block, seen from the side. */
  .book::before{content:'';position:absolute;inset:4px 0 4px auto;width:calc(var(--pages) + 4px);background:repeating-linear-gradient(90deg,var(--parchment) 0 1px,color-mix(in srgb,var(--parchment),var(--parchment-ink) 22%) 1px 2px);border:1px solid color-mix(in srgb,var(--parchment),var(--parchment-ink) 40%)}
  .cover{position:relative;display:block;height:100%;background:var(--leather);box-shadow:0 3px 7px -3px color-mix(in srgb,var(--parchment-ink) 70%,transparent)}
  /* The spine, with raised bands on a campaign. */
  .cover::before{content:'';position:absolute;inset:0 auto 0 0;width:var(--spine);background:color-mix(in srgb,var(--leather),#000 24%);border-right:1px solid color-mix(in srgb,var(--leather),#000 48%)}
  .campaign .cover::after{content:'';position:absolute;left:0;top:14%;width:var(--spine);height:72%;border-block:4px double var(--brass)}
  /* A booklet has no spine: the picture runs to the fold, held by three stitches. */
  .oneshot .front{left:0}
  .oneshot .cover::before{z-index:1;width:calc(var(--spine)*.6);background:linear-gradient(var(--parchment) 0 0) right 22%/2px 9% no-repeat,linear-gradient(var(--parchment) 0 0) right 50%/2px 9% no-repeat,linear-gradient(var(--parchment) 0 0) right 78%/2px 9% no-repeat;border-right:1px solid #0005;pointer-events:none}
  .oneshot .area{left:calc(var(--w)*.11)}
  .oneshot .area.wide{left:0}
  .front{position:absolute;inset:0 0 0 var(--spine);overflow:hidden}
  img,.dim{position:absolute;inset:0;width:100%;height:100%}
  img{object-fit:cover;user-select:none}
  .dim{background:#000}
  .border{position:absolute;inset:calc(var(--w)*.035);border:max(1px,calc(var(--w)*.007)) solid;pointer-events:none}
  .border.double{border-width:max(3px,calc(var(--w)*.02));border-style:double}
  .area{position:absolute;inset:calc(var(--w)*.075)}
  .area.wide{inset-inline:0}
  .words{--behind:color-mix(in srgb,var(--leather),#000 30%);position:absolute;box-sizing:border-box;width:max-content;max-width:100%}
  .name,.kind{display:block;font-size:calc(var(--w)*var(--share));overflow-wrap:break-word;white-space:pre-line;text-wrap:balance}
  /* Many of the fonts have one weight, and a faked bold clogs up. */
  .words{font-synthesis-weight:none}
  .kind{line-height:1.25}
  .name + .kind{margin-top:calc(var(--w)*.03)}
  /* Darkens the picture where the words are, as the app's painted banners do. */
  .words.shade{text-shadow:0 1px calc(var(--w)*.02) #0007}
  span.shade:not(.words){--behind:#120c08;position:absolute;inset:0;background:linear-gradient(transparent calc(var(--at) - 48%),color-mix(in srgb,var(--behind) 60%,transparent) calc(var(--at) - 8%) calc(var(--at) + 8%),transparent calc(var(--at) + 48%))}
  .shadow{text-shadow:0 calc(var(--w)*.006) calc(var(--w)*.012) color-mix(in srgb,var(--behind) 85%,transparent),0 calc(var(--w)*.01) calc(var(--w)*.05) color-mix(in srgb,var(--behind) 60%,transparent)}
  .outline{-webkit-text-stroke:calc(var(--w)*.02) var(--behind);paint-order:stroke fill}
  /* A paper label with a ruled edge, and a cloth band between two rules. */
  .plate{background:var(--behind);padding:calc(var(--w)*.075) calc(var(--w)*.09);outline:max(1px,calc(var(--w)*.005)) solid color-mix(in srgb,currentColor 55%,transparent);outline-offset:calc(var(--w)*-.03);box-shadow:0 1px 3px #0006}
  .band{width:100%;background:var(--behind);padding:calc(var(--w)*.055) calc(var(--w)*.09);border-block:max(1px,calc(var(--w)*.007)) solid var(--brass);box-shadow:0 1px 3px #0005}
  .editing .front{cursor:grab;touch-action:none}
  .editing .words{cursor:move;touch-action:none}
  .editing .words:hover,.editing .words:focus-visible{outline:1px dashed currentColor;outline-offset:3px}
</style>
