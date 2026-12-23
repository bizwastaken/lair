<script lang="ts">
  import {app} from '../store.svelte';
  import {toolkit,showTool} from '../toolkit.svelte';
  import {drawer} from './reference.svelte';
  import {compendium} from './compendium.svelte';
  import {stockPrice,type Shop} from './tableMath';
  import {localPrice} from './currency';
  import {shopCurrency} from './shopCurrency.svelte';
  import Icon from '../components/Icon.svelte';

  let {id}:{id:string}=$props();
  compendium.load();
  const stock=$derived((app.settings.shopsV1 as Shop[]).find(s=>s.id===id));
  const money=shopCurrency(()=>stock);
  function open(){
    toolkit.shop=id;

    showTool('Shops');
  }
</script>
{#if stock}
  <section>
    <header>
      <strong><Icon name="store" size={16}/> {stock.keeper||'Inventory'}</strong>
      <button class="btn small" onclick={open}>Open shop</button>
    </header>
    {#if stock.stock.length}
      <details>
        <summary>Inventory · {stock.stock.length} lines</summary>
        {#each stock.stock as row}
          {@const item=compendium.bySlug(row.slug)}
          {@const cp=stockPrice(row,item?.data.cost,stock)}
          {#if (item||row.name)&&cp}
            <button class="item" disabled={!item} onclick={()=>item&&drawer.showEntry(item)}>
              <span>{row.name??item?.name}</span>
              <small>{row.qty?row.qty+' in stock':'Sold out'}</small>
              <b>{localPrice(cp,money.current)}</b>
            </button>
          {:else}<p>Item unavailable · {row.slug}</p>{/if}
        {/each}
      </details>
    {/if}
  </section>
{/if}
<style>
  section{border-left:3px solid var(--accent);background:var(--bg-raised);padding:12px;margin:10px 0;font-size:13px}
  header,strong,.item{display:flex;gap:10px;align-items:center;justify-content:space-between;color:var(--accent)}
  strong{font:600 18px var(--font-display)}
  details{margin-top:8px}
  summary{cursor:pointer;padding:4px 0}
  .item{text-align:left;width:100%;padding:7px;border-top:1px solid var(--line)}
  span{flex:1}
  small,b{color:var(--ink-2);font-size:12px}
  .item:hover{background:var(--accent-soft)}
</style>
