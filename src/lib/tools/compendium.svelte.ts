// Reuse the shared pack across campaigns, with a fallback for older worlds.
import { award } from './tableMath';
import { api } from '../api';
import { app } from '../store.svelte';

export interface Entry {
  slug: string;
  name: string;
  kind: string;
  source: string;
  // The compendium's own shape (see Statblock.svelte for what's read).
  data: Record<string, any>;
}

class Compendium {
  private pack = $state.raw<Entry[]>([]);
  get custom():Entry[]{return (app.settings.customCreatures as Entry[]|undefined)??[]}
  get entries(){return this.custom.length?[...this.custom,...this.pack]:this.pack}
  status = $state<'idle' | 'loading' | 'ready' | 'missing'>('idle');
  private loadedFor: string | null = null;

  async load(force=false) {
    const shared=app.device?.library;
    const world = JSON.stringify([app.worldPath,shared]);
    if (!force && this.loadedFor === world && this.status !== 'idle') return;
    this.loadedFor = world;
    this.status = 'loading';
    this.pack=[];
    try {
      if (!app.worldPath && api.backend === 'sqlite') throw new Error('no world');
      const loadPack=(path:string)=>fetch(api.assetUrl(path,'compendium.json.gz'),{cache:'no-store'}).catch(()=>null);
      let res=shared?await loadPack(shared):null;
      if(!res?.ok)res=await loadPack(app.worldPath??'');
      if(!res?.ok)throw new Error('missing');
      const bytes = new Uint8Array(await res.arrayBuffer());
      // Some servers unpack .gz on the way; only decompress when it's still gzip.
      const text = bytes[0] === 0x1f && bytes[1] === 0x8b
        ? await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text()
        : new TextDecoder().decode(bytes);
      const raw = JSON.parse(text) as { entities: { slug: string; name: string; entityType: string; data: Record<string, any> }[] };
      if(this.loadedFor!==world)return;
      this.pack = raw.entities.filter(e=>!/obojima|yatamon/i.test(e.data?.source??'')).map((e) => {
        const { raw: _drop, ...data } = e.data ?? {};
        return { slug: e.slug, name: e.name, kind: e.entityType, source: String(data.source ?? ''), data };
      });
      this.status = 'ready';
    } catch {
      if(this.loadedFor!==world)return;
      this.pack = [];
      this.status = 'missing';
    }
  }

  search(q: string, kinds: string[], limit = 30): Entry[] {
    const n = q.trim().toLowerCase();
    if (!n) return [];
    const hits: [number, Entry][] = [];
    for (const e of this.entries) {
      if (!kinds.includes(e.kind)) continue;
      const name = e.name.toLowerCase();
      const at = name.indexOf(n);
      if (at < 0) continue;
      // Exact, then starts-with, then anywhere; 2024 books before older ones.
      const score = (name === n ? 0 : at === 0 ? 1 : 2) * 10 + (e.data.edition === '2024' ? 0 : 1);
      hits.push([score, e]);
    }
    return hits.sort((a, b) => a[0] - b[0] || a[1].name.localeCompare(b[1].name)).slice(0, limit).map((h) => h[1]);
  }

  bySlug(slug: string) {
    return this.entries.find((e) => e.slug === slug);
  }
}

export const compendium = new Compendium();

export function xpOf(e:Entry):number {
  const given=e.data.cr?.xp??e.data.xp;
  return typeof given==='number'?given:award(crOf(e));
}

export function crOf(e: Entry): string {
  const cr = e.data.cr;
  const fraction:Record<string,string>={'0.125':'1/8','0.25':'1/4','0.5':'1/2'};
  if(fraction[String(cr)])return fraction[String(cr)];
  return cr == null ? '' : String(typeof cr === 'object' ? cr.cr ?? '' : cr);
}

const crNum = (cr: string) => (cr.includes('/') ? Number(cr.split('/')[0]) / Number(cr.split('/')[1]) : Number(cr) || 0);
export const profBonus = (cr: string) => Math.max(2, 2 + Math.floor((Math.ceil(crNum(cr)) - 1) / 4));

/** Hit points, armour class and initiative bonus of a creature entry. */
export function vitals(e: Entry) {
  const d = e.data;
  const hp = Number(d.hp?.average ?? d.hp ?? 0) || 0;
  const first = Array.isArray(d.ac) ? d.ac[0] : d.ac;
  const ac = Number(typeof first === 'object' ? first?.ac : first) || 10;
  const cr = crOf(e);
  const dexMod = Math.floor((Number(d.abilities?.dex ?? 10) - 10) / 2);
  // 2024 stat blocks add proficiency to initiative.
  const init = typeof d.initiative === 'number' ? d.initiative : dexMod + (d.initiative?.proficiency ? profBonus(cr) * Number(d.initiative.proficiency) : 0);
  return { hp, ac, init, formula: d.hp?.formula as string | undefined, cr };
}
