<script lang="ts">
  // A creation as a book. A campaign is a thick leather volume, a mini adventure a
  // slimmer one, and a one-shot a stitched paper booklet.
  import {kindName,type Kind,type Leather} from '../books';
  let {title,kind,leather,picture='',note=''}:{title:string;kind:Kind;leather:Leather;picture?:string;note?:string}=$props();
</script>

<span class="book {kind}" style:--leather={'var(--leather-'+leather+')'}>
  <span class="cover">
    <span class="frame">
      <span class="picture" style:background-image={picture?'url("'+picture+'")':undefined}></span>
      <span class="name" class:long={title.length>22}>{title}</span>
      <span class="kind">{note||kindName(kind)}</span>
    </span>
  </span>
</span>

<style>
  .book{--w:176px;--pages:11px;--spine:15px;position:relative;display:block;width:calc(var(--w) + var(--pages));height:calc(var(--w)*1.42);padding-right:var(--pages);text-align:center}
  .adventure{--w:160px;--pages:6px;--spine:11px}
  .oneshot{--w:146px;--pages:2px;--spine:12px}
  /* The page block, seen from the side. */
  .book::before{content:'';position:absolute;inset:4px 0 4px auto;width:calc(var(--pages) + 4px);background:repeating-linear-gradient(90deg,var(--parchment) 0 1px,color-mix(in srgb,var(--parchment),var(--parchment-ink) 22%) 1px 2px);border:1px solid color-mix(in srgb,var(--parchment),var(--parchment-ink) 40%)}
  .cover{position:relative;display:flex;height:100%;padding:9px 9px 9px calc(var(--spine) + 9px);background:var(--leather);color:var(--on-art);box-shadow:0 3px 7px -3px color-mix(in srgb,var(--parchment-ink) 70%,transparent)}
  /* The spine, with raised bands on a campaign. */
  .cover::before{content:'';position:absolute;inset:0 auto 0 0;width:var(--spine);background:color-mix(in srgb,var(--leather),#000 24%);border-right:1px solid color-mix(in srgb,var(--leather),#000 48%)}
  .campaign .cover::after{content:'';position:absolute;left:0;top:14%;width:var(--spine);height:72%;border-block:4px double var(--brass)}
  .frame{flex:1;min-width:0;display:flex;flex-direction:column;border:1px solid var(--brass);outline:1px solid color-mix(in srgb,var(--brass) 45%,transparent);outline-offset:-4px;padding:6px}
  .picture{flex:1 1 56%;min-height:0;background:color-mix(in srgb,var(--leather),#000 25%) center/cover}
  .name{flex:0 0 auto;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;line-clamp:3;overflow:hidden;margin:9px 3px 5px;font:600 18px/1.12 var(--font-display);overflow-wrap:anywhere}
  .name.long{font-size:15px}
  .kind{margin-bottom:5px;font:500 11px/1.2 var(--font-ui);color:var(--brass)}
  .oneshot .cover{background:var(--parchment);color:var(--parchment-ink);outline:1px solid color-mix(in srgb,var(--parchment),var(--parchment-ink) 35%);outline-offset:-1px}
  .oneshot .cover::before{background:none;border-right:2px dashed var(--leather)}
  .oneshot .frame{border-color:color-mix(in srgb,var(--parchment-ink) 45%,transparent);outline:none}
  .oneshot .kind{color:var(--leather)}
</style>
