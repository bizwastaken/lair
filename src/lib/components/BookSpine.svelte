<script lang="ts">
  // A book seen from the side, as it stands on the shelf, with its name down the spine.
  import type {Kind,Leather} from '../books';
  import {fontOf,PLAIN_COVER,spineShare,type CoverDesign} from '../coverDesign';
  let {title,kind,leather,design=PLAIN_COVER,scale=1}:{title:string;kind:Kind;leather:Leather;design?:CoverDesign;scale?:number}=$props();
</script>

<span class="spine {kind}" style:--leather={'var(--leather-'+leather+')'} style:--s={scale}>
  <span class="name" style:color={design.spineColor||undefined} style:font-family={fontOf(design)} style:--share={spineShare(title,kind,design)}
    style:font-weight={design.bold?700:400} style:font-style={design.italic?'italic':'normal'} style:text-transform={design.caps?'uppercase':'none'}>{title}</span>
</span>

<style>
  /* The heights match the covers in BookCover. */
  .spine{--w:calc(176px*var(--s));--thick:calc(46px*var(--s));position:relative;display:flex;align-items:center;justify-content:center;width:var(--thick);height:calc(var(--w)*1.42);
    background:var(--leather);color:var(--on-art);border-inline:1px solid color-mix(in srgb,var(--leather),#000 45%);box-shadow:0 3px 7px -3px color-mix(in srgb,var(--parchment-ink) 70%,transparent)}
  .adventure{--w:calc(160px*var(--s));--thick:calc(35px*var(--s))}
  .oneshot{--w:calc(146px*var(--s));--thick:calc(25px*var(--s))}
  /* Raised bands on a campaign, a single rule on an adventure, stitches on a one-shot. */
  .spine::before,.spine::after{content:'';position:absolute;inset-inline:0;height:calc(8px*var(--s));border-block:1px solid var(--brass)}
  .spine::before{top:6%}
  .spine::after{bottom:6%}
  .adventure::before,.adventure::after{height:0;border-bottom:0}
  .oneshot::before,.oneshot::after{height:0;border-block:0 2px;border-bottom-style:dashed;border-color:var(--parchment)}
  .name{font-synthesis-weight:none;writing-mode:vertical-rl;max-height:78%;max-width:92%;overflow:hidden;text-align:center;text-wrap:balance;overflow-wrap:anywhere;font-size:calc(var(--w)*var(--share));line-height:1.08}
  .oneshot .name{white-space:nowrap;text-overflow:ellipsis}
</style>
