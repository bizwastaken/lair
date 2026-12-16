// Markdown rendering: GitHub-flavoured Markdown plus Obsidian-style
// [[wikilinks]] and > [!callout] blocks. `> [!secret]` callouts are DM-only
// and are hidden when secrets are switched off (for showing players).

import { Marked, type Tokens } from 'marked';
import DOMPurify from 'dompurify';

export interface RenderOptions {
  resolve: (title: string) => { id: string; type_id: string } | undefined;
  showSecrets: boolean;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

const CALLOUT_ICONS: Record<string, string> = {
  secret: '✦', note: '✎', info: 'ℹ', tip: '✧', warning: '⚠', danger: '☠', quote: '❝', example: '◆', question: '?', success: '✓', clue: '⌕', infobox: '❖', stats: '▤',
};

export function render(md: string, opts: RenderOptions): string {
  const marked = new Marked({ gfm: true, breaks: false });
  marked.use({
    extensions: [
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
          const m = /^> ?\[!(\w+)\]([+-]?) ?(.*)(?:\n|$)((?:>.*(?:\n|$))*)/.exec(src);
          if (!m) return;
          const inner = m[4].replace(/^> ?/gm, '');
          const token = {
            type: 'callout',
            raw: m[0],
            kind: m[1].toLowerCase(),
            fold: m[2],
            title: m[3],
            tokens: [] as Tokens.Generic[],
          };
          this.lexer.blockTokens(inner, token.tokens);
          return token;
        },
        renderer(token) {
          const t = token as unknown as { kind: string; fold: string; title: string; tokens: Tokens.Generic[] };
          if (t.kind === 'secret' && !opts.showSecrets) return '';
          const title = t.title || t.kind.charAt(0).toUpperCase() + t.kind.slice(1);
          const icon = CALLOUT_ICONS[t.kind] ?? '◆';
          const body = this.parser.parse(t.tokens);
          const tag = t.fold ? 'details' : 'div';
          const open = t.fold === '+' ? ' open' : '';
          const head = t.fold
            ? `<summary class="callout-title"><span class="callout-icon">${icon}</span>${esc(title)}</summary>`
            : `<div class="callout-title"><span class="callout-icon">${icon}</span>${esc(title)}</div>`;
          return `<${tag} class="callout callout-${esc(t.kind)}"${open}>${head}<div class="callout-body">${body}</div></${tag}>`;
        },
      },
    ],
  });
  // Obsidian comments %% like this %% are prep notes: never shown.
  const src = md.replace(/%%[\s\S]*?%%/g, '');
  const html = marked.parse(src, { async: false }) as string;
  return DOMPurify.sanitize(html, { ADD_ATTR: ['data-title', 'open'], ADD_TAGS: ['details', 'summary', 'mark'] });
}
