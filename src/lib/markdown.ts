// Markdown rendering: GitHub-flavoured Markdown plus Obsidian-style
// [[wikilinks]] and > [!callout] blocks. `> [!secret]` callouts are DM-only
// and are hidden when secrets are switched off (for showing players).

import { Marked, type Tokens } from 'marked';
import { calloutKind } from './callouts';
import {highlights,tableAmounts} from './noteHighlights';
import {difficultyChecks} from './difficulty';
import DOMPurify from 'dompurify';

export interface RenderOptions {
  resolve: (title: string) => { id: string; type_id: string } | undefined;
  showSecrets: boolean;
  /** Turn an image path like assets/map.png into a loadable URL. */
  asset?: (src: string) => string;
  /** Body of an embedded page, if it is loaded. */
  embed?: (title: string) => string | undefined;
  depth?: number;
}

export const IMAGE_EXT = /\.(png|jpe?g|gif|webp|svg|avif)$/i;

/** Page titles embedded with ![[Title]] or ![[Title#Section]] (not images). */
export function embedTitles(md: string): string[] {
  const out = new Set<string>();
  for (const m of md.matchAll(/!\[\[([^\]|#]+)/g)) if (!IMAGE_EXT.test(m[1].trim())) out.add(m[1].trim());
  return [...out];
}

/** The part of `md` under the heading `heading`, up to the next heading of the same or higher level. */
export function sectionOf(md: string, heading: string): string {
  const lines = md.split(/\r?\n/);
  const want = heading.trim().toLowerCase();
  const start = lines.findIndex((l) => /^#{1,6}\s/.test(l) && l.replace(/^#+\s*/, '').trim().toLowerCase() === want);
  if (start < 0) return '';
  const level = /^#+/.exec(lines[start])![0].length;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    const h = /^(#{1,6})\s/.exec(lines[i]);
    if (h && h[1].length <= level) {
      end = i;
      break;
    }
  }
  return lines.slice(start + 1, end).join('\n').trim();
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export function render(md: string, opts: RenderOptions): string {
  const marked = new Marked({ gfm: true, breaks: false });
  marked.use({
    extensions: [
      {
        name:'noteHighlight',
        level:'inline',
        start:src=>src.indexOf('=='),
        tokenizer(src){
          if(!src.startsWith('=='))return;
          const span=highlights(src).next().value;
          if(!span||span.from!==0)return;
          return {type:'noteHighlight',raw:src.slice(0,span.to),tone:span.tone,tokens:this.lexer.inlineTokens(span.text)};
        },
        renderer(token){
          return '<mark class="note-highlight tone-'+token.tone+'">'+this.parser.parseInline(token.tokens!)+'</mark>';
        },
      },
      {
        // A page embedded on its own line: ![[Page]] or ![[Page#Section]].
        name: 'embedBlock',
        level: 'block',
        start: (src: string) => src.match(/^!\[\[/m)?.index,
        tokenizer(src: string) {
          const m = /^!\[\[([^\]|#]+)(?:#([^\]|]*))?(?:\|([^\]]*))?\]\][ \t]*(?:\n|$)/.exec(src);
          if (m && !IMAGE_EXT.test(m[1].trim())) return { type: 'embedBlock', raw: m[0], title: m[1].trim(), section: (m[2] ?? '').replace(/^\^.*/, '').trim() };
        },
        renderer(token) {
          const t = token as unknown as { title: string; section: string };
          const hit = opts.resolve(t.title);
          const name = esc(t.title + (t.section ? ` › ${t.section}` : ''));
          const link = `<a class="${hit ? `wikilink type-${hit.type_id}` : 'wikilink unresolved'}" data-title="${esc(t.title)}" href="#">${name}</a>`;
          const depth = opts.depth ?? 0;
          const body = hit && depth < 2 ? opts.embed?.(t.title) : undefined;
          if (body === undefined) return `<div class="embed embed-pending"><div class="embed-head">${link}</div></div>`;
          const part = t.section ? sectionOf(body, t.section) : body;
          const inner = part ? render(part, { ...opts, depth: depth + 1 }) : '<p class="muted">No content under that heading.</p>';
          return `<div class="embed"><div class="embed-head">${link}</div><div class="embed-body">${inner}</div></div>`;
        },
      },
      {
        // Images: ![[map.png]] or ![[map.png|300]].
        name: 'embedInline',
        level: 'inline',
        start: (src: string) => src.indexOf('![['),
        tokenizer(src: string) {
          const m = /^!\[\[([^\]|#]+)(?:#[^\]|]*)?(?:\|([^\]]*))?\]\]/.exec(src);
          if (m) return { type: 'embedInline', raw: m[0], title: m[1].trim(), size: (m[2] ?? '').trim() };
        },
        renderer(token) {
          const t = token as unknown as { title: string; size: string };
          if (IMAGE_EXT.test(t.title)) {
            const w = /^(\d+)(?:x\d+)?$/.exec(t.size);
            const src = opts.asset ? opts.asset(t.title) : t.title;
            return `<img class="embed-img" src="${esc(src)}" alt="${esc(w ? '' : t.size)}"${w ? ` width="${w[1]}"` : ''}>`;
          }
          const hit = opts.resolve(t.title);
          return `<a class="${hit ? `wikilink type-${hit.type_id}` : 'wikilink unresolved'}" data-title="${esc(t.title)}" href="#">${esc(t.title)}</a>`;
        },
      },
      {
        name: 'wikilink',
        level: 'inline',
        start: (src: string) => src.indexOf('[['),
        tokenizer(src: string) {
          const m = /^\[\[([^\]|#]+)(#[^\]|]*)?(?:\|([^\]]*))?\]\]/.exec(src);
          if (m) return { type: 'wikilink', raw: m[0], title: m[1].trim(), label: (m[3] ?? m[1]).trim() };
        },
        renderer(token) {
          const t = token as unknown as { title: string; label: string };
          const hit = opts.resolve(t.title);
          const cls = hit ? `wikilink type-${hit.type_id}` : 'wikilink unresolved';
          return `<a class="${cls}" data-title="${esc(t.title)}" href="#">${esc(t.label)}</a>`;
        },
      },
      {
        name: 'callout',
        level: 'block',
        start: (src: string) => src.match(/^> ?\[!/m)?.index,
        tokenizer(src: string) {
          const m = /^> ?\[!([\w-]+)\]([+-]?) ?(.*)(?:\n|$)((?:>(?! ?\[!).*(?:\n|$))*)/.exec(src);
          if (!m) return;
          const inner = m[4].replace(/^> ?/gm, '');
          const token = {
            type: 'callout',
            raw: m[0],
            kind: calloutKind(m[1]),
            fold: m[2],
            title: m[3],
            tokens: [] as Tokens.Generic[],
          };
          this.lexer.blockTokens(inner, token.tokens);
          return token;
        },
        renderer(token) {
          const t = token as unknown as { kind: string; fold: string; title: string; tokens: Tokens.Generic[] };
          if ((t.kind === 'secret' || t.kind === 'puzzle') && !opts.showSecrets) return '';
          const title = t.title || t.kind.charAt(0).toUpperCase() + t.kind.slice(1);
          const body = this.parser.parse(t.tokens);
          // Every callout folds. A minus sign after its kind starts it closed, as in Obsidian.
          return `<details class="callout callout-${esc(t.kind)}"${t.fold === '-' ? '' : ' open'}><summary class="callout-title"><span class="callout-icon"></span><span>${esc(title)}</span><span class="callout-chevron"></span></summary><div class="callout-body">${body}</div></details>`;
        },
      },
    ],
  });
  // Obsidian comments %% like this %% are prep notes: never shown.
  const src = md.replace(/%%[\s\S]*?%%/g, '');
  const html = marked.parse(src, { async: false }) as string;
  const config = {
    ADD_ATTR: ['data-title', 'open'], ADD_TAGS: ['details', 'summary', 'mark'],
    ALLOWED_URI_REGEXP: /^(?:(?:(?:f|ht)tps?|mailto|tel|asset|blob):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i,
  };
  if (!/\bDC|d\d|[csegp]p\b/i.test(html)) return DOMPurify.sanitize(html,config);
  const body = DOMPurify.sanitize(html,{...config,RETURN_DOM:true});
  if (!body) return '';
  // Work on text only, never on link destinations, code or already rendered embeds.
  const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
  const nodes:Text[] = [];
  while(walker.nextNode()) nodes.push(walker.currentNode as Text);
  for(const node of nodes){
    if(node.parentElement?.closest('pre, code, .cm-dc, .note-dice, .note-money, .note-highlight')) continue;
    let from=0;
    const spans=[...tableAmounts(node.data)];
    for(const check of difficultyChecks(node.data)){
      spans.push({from:check.index!,to:check.index!+check[0].length,kind:'dc'});
    }
    for(const span of spans.sort((a,b)=>a.from-b.from)){
      if(span.from<from)continue;
      const badge=document.createElement('span');
      badge.className=span.kind==='dc'?'cm-dc':'note-'+span.kind;
      badge.textContent=node.data.slice(span.from,span.to);
      node.before(node.data.slice(from,span.from),badge);
      from=span.to;
    }
    if(from) node.deleteData(0,from);
  }
  return body.innerHTML;
}
