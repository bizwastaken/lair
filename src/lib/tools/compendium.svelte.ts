// Reuse the shared pack across campaigns, with a fallback for older worlds.
import {spellIndex} from './creatureSpells';
import { award } from './tableMath';
import { crOf, includeEntry, isWeapon } from './compendiumFilter';
import basics from './basicCreatures.json';
import { api } from '../api';
import { app } from '../store.svelte';

export interface Entry {
  slug: string;
  name: string;
  kind: string;
  source: string;
  book?: string;
  // The compendium's own shape (see Statblock.svelte for what's read).
  data: Record<string, any>;
}

/** Everyday people, always there even without a compendium. Copied from the free starter rules. */
export const BASICS=basics as unknown as Entry[];

type Pack={entities?:{slug:string;name:string;entityType:string;compendium?:string;data:Record<string,any>}[]};
/** What a compendium file holds: null when there is no file, and no entities when it can't be read. */
async function readPack(url:string):Promise<Pack|null>{
  const res=await fetch(url,{cache:'no-store'}).catch(()=>null);
  // The browser preview answers with its own page when there is no such file.
  if(!res?.ok||res.headers.get('content-type')?.includes('text/html'))return null;
  try{
    const bytes=new Uint8Array(await res.arrayBuffer());
    // Some servers unpack .gz on the way; only decompress when it's still gzip.
    const text=bytes[0]===0x1f&&bytes[1]===0x8b
      ?await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text()
      :new TextDecoder().decode(bytes);
    const pack=JSON.parse(text) as Pack;
    return Array.isArray(pack?.entities)?pack:{};
  }catch{return {}}
}

class Compendium {
  private pack = $state.raw<Entry[]>([]);
  readonly spellNames=$derived(spellIndex(this.pack));
  get custom():Entry[]{return (app.settings.customCreatures as Entry[]|undefined)??[]}
  get entries(){return this.custom.length?[...this.custom,...this.pack]:this.pack}
  status = $state<'idle' | 'loading' | 'ready' | 'missing'>('idle');
  /** Showing the free rules that come with the app, because no compendium file was found. */
  starter = $state(false);
  /** There is a compendium file, but it could not be read. */
  damaged = $state(false);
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
      let raw=shared?await readPack(api.assetUrl(shared,'compendium.json.gz')):null;
      if(!raw?.entities)raw=await readPack(api.assetUrl(app.worldPath??'','compendium.json.gz'))??raw;
      const own=!!raw?.entities,damaged=!own&&!!raw;
      if(!raw?.entities)raw=await readPack('/starter/srd.json.gz');
      if(!raw?.entities)throw new Error('missing');
      if(this.loadedFor!==world)return;
      this.pack = raw.entities.filter(e=>includeEntry(e.entityType,e.data)).map((e) => {
        const { raw: _drop, ...data } = e.data ?? {};
        const book = isWeapon(e.entityType,data.type) ? e.compendium : undefined;
        return { slug: e.slug, name: e.name, kind: e.entityType, source: String(data.source ?? ''), book, data };
      });
      this.starter = !own;
      this.damaged = damaged;
      this.status = 'ready';
    } catch {
      if(this.loadedFor!==world)return;
      this.pack = [];
      this.starter = false;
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
    const exact = this.entries.find((e) => e.slug === slug);
    // Encounters and links made with the starter rules keep working once the DM adds a compendium of their own.
    const [, kind, name] = /^srd-([a-z]+)-(.+)$/.exec(slug ?? '') ?? [];
    const basic = BASICS.find((e) => e.slug === slug);
    if (exact || !name || this.starter) return exact ?? basic;
    const alike = this.pack.filter((e) => e.kind === kind && e.name.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9]+/g, '-') === name);
    return alike.find((e) => e.data.edition === '2024') ?? alike[0] ?? basic;
  }
}

export const compendium = new Compendium();

export function xpOf(e:Entry):number {
  const given=e.data.cr?.xp??e.data.xp;
  return typeof given==='number'?given:award(crOf(e));
}

export {crOf};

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
