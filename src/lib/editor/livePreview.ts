import {calloutHint,calloutKind,noteCallouts,quotedPrompt} from '../callouts';
// Obsidian-style live preview for CodeMirror 6: the page is always editable Markdown,
// but headings, emphasis, links, lists, callouts, prompts and images look finished
// except on the line you are typing on, where the raw Markdown shows.

import { EditorSelection, EditorState, StateEffect, StateField, type Range } from '@codemirror/state';
import { Decoration, EditorView, WidgetType, type DecorationSet } from '@codemirror/view';
import { ensureSyntaxTree,foldedRanges,unfoldEffect } from '@codemirror/language';
import {startCompletion} from '@codemirror/autocomplete';
import type {PageSummary} from '../types';
import {highlights,tableAmounts} from '../noteHighlights';
import {difficultyChecks} from '../difficulty';
import {outline} from './headingTools';
import {reviewEntries,addReviewMembers,initials} from './partyReview';
import {sessionBlock,type InlineEncounter} from './sessionBlock';

export interface LiveOptions {
  party?:()=>PageSummary[]|undefined;
  mountBlock?:(target:HTMLElement,data:InlineEncounter|'quests',edit?:()=>void)=>()=>void;
  /** Is there a page with this title? */
  exists: (title: string) => boolean;
  /** Loadable URL for an image path. */
  asset: (src: string) => string;
  /** Rendered HTML for an embed or table (shown when the caret is elsewhere). */
  renderBlock: (markdown: string) => string;
  /** Put a picture, or a handout callout, on the players' TV. Missing when that is switched off. */
  onTv?: (what: { src: string } | { callout: string }) => void;
}

function tvButton(run: () => void) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'show-tv';
  b.textContent = 'Show on player screen';
  b.onclick = run;
  return b;
}

const IMAGE = /\.(png|jpe?g|gif|webp|svg|avif)$/i;

class Portrait extends WidgetType {
  constructor(readonly label:string,readonly src:string){super()}
  eq(o:Portrait){return o.label===this.label&&o.src===this.src}
  toDOM(view:EditorView){
    const doc=view.dom.ownerDocument;
    const icon=doc.createElement('span');
    icon.className='cm-review-portrait';
    icon.setAttribute('aria-hidden','true');
    icon.textContent=initials(this.label);
    if(this.src){
      const img=doc.createElement('img');
      img.alt='';
      img.onerror=()=>img.remove();
      img.src=this.src;
      icon.append(img);
    }
    return icon;
  }
}

class AddParty extends WidgetType {
  constructor(readonly change:NonNullable<ReturnType<typeof addReviewMembers>>){super()}
  eq(o:AddParty){return o.change.from===this.change.from&&o.change.to===this.change.to&&o.change.insert===this.change.insert}
  toDOM(view:EditorView){
    const b=view.dom.ownerDocument.createElement('button');
    b.type='button';
    b.className='cm-add-party btn small ghost';
    b.textContent='+ Add party';
    const {from,to,insert,anchor,missing}=this.change;
    b.title='Add '+missing.join(', ');
    b.onclick=()=>{
      const effects:StateEffect<unknown>[]=[];
      foldedRanges(view.state).between(from,to,(a,b)=>{effects.push(unfoldEffect.of({from:a,to:b}))});
      if(effects.length)view.dispatch({effects});
      view.dispatch({changes:{from,to,insert},selection:{anchor},scrollIntoView:true});
      view.focus();
    };
    return b;
  }
}

const cleanups=new WeakMap<HTMLElement,()=>void>();
class SessionWidget extends WidgetType {
  constructor(readonly source:string,readonly from:number,readonly data:InlineEncounter|'quests',readonly mount:NonNullable<LiveOptions['mountBlock']>,readonly locked:boolean){super()}
  eq(o:SessionWidget){return o.source===this.source&&o.from===this.from&&o.locked===this.locked}
  toDOM(view:EditorView){
    const box=view.dom.ownerDocument.createElement('div');
    box.className='cm-session-block';
    const edit=()=>{
      const row=/^\s*- +\d+: */m.exec(this.source);
      const anchor=this.from+(row?row.index+row[0].length:0);
      view.focus();
      view.dispatch({selection:{anchor},effects:setFocus.of(true),scrollIntoView:true});
      if(row&&!this.source.slice(row.index+row[0].length).split('\n')[0].trim())startCompletion(view);
    };
    cleanups.set(box,this.mount(box,this.data,this.locked?undefined:edit));
    return box;
  }
  destroy(dom:HTMLElement){cleanups.get(dom)?.();cleanups.delete(dom)}
}

class LinkSlot extends WidgetType {
  constructor(readonly pos:number){super()}
  eq(o:LinkSlot){return o.pos===this.pos}
  toDOM(view:EditorView){
    const btn=view.dom.ownerDocument.createElement('button');
    btn.type='button';
    btn.textContent='Link note';
    btn.className='cm-link-slot';
    btn.onclick=()=>{
      view.focus();
      view.dispatch({selection:{anchor:this.pos+2},effects:setFocus.of(true)});
      startCompletion(view);
    };
    return btn;
  }
}

class BulletWidget extends WidgetType {
  toDOM() {
    const s = document.createElement('span');
    s.className = 'cm-bullet';
    s.textContent = '◆';
    return s;
  }
  eq() {
    return true;
  }
}

class CheckWidget extends WidgetType {
  constructor(
    readonly checked: boolean,
    readonly pos: number,
    readonly locked: boolean,
  ) {
    super();
  }
  eq(o: CheckWidget) {
    return o.checked === this.checked && o.pos === this.pos && o.locked === this.locked;
  }
  toDOM(view: EditorView) {
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.className = 'cm-check';
    box.checked = this.checked;
    box.disabled = this.locked;
    box.onmousedown = (e) => e.preventDefault();
    box.onclick = () => view.dispatch({ changes: { from: this.pos + 1, to: this.pos + 2, insert: this.checked ? ' ' : 'x' } });
    return box;
  }
  ignoreEvent() {
    return false;
  }
}

class ImageWidget extends WidgetType {
  constructor(
    readonly src: string,
    readonly width: string,
    readonly onTv: LiveOptions['onTv'],
  ) {
    super();
  }
  eq(o: ImageWidget) {
    return o.src === this.src && o.width === this.width;
  }
  toDOM() {
    const img = document.createElement('img');
    img.className = 'cm-img';
    img.src = this.src;
    if (this.width) img.width = Number(this.width);
    const box = document.createElement('span');
    box.className = 'cm-shot';
    box.append(img);
    if (this.onTv) box.append(tvButton(() => this.onTv?.({ src: img.src })));
    return box;
  }
}

// Rendered Markdown can combine several quoted lines in one text node. Match
// visible words in DOM order, keeping source offsets through punctuation and markup.
export function clickedOffset(root:Element,e:MouseEvent,source:string,start=0){
  const doc=root.ownerDocument;
  const caret=doc.caretPositionFromPoint?.(e.clientX,e.clientY);
  const range=!caret?doc.caretRangeFromPoint?.(e.clientX,e.clientY):undefined;
  const node=caret?.offsetNode??range?.startContainer;
  const offset=caret?.offset??range?.startOffset??0;
  if(node?.nodeType!==3||!root.contains(node))return;
  const runs=doc.createTreeWalker(root,4);
  let at=start;
  for(let run=runs.nextNode();run;run=runs.nextNode()){
    if(run.parentElement?.closest('.embed,.callout-icon,button'))continue;
    const text=run.textContent??'';
    let last=0;
    for(const word of text.matchAll(/\S+/g)){
      const index=source.indexOf(word[0],at);
      if(index<0)continue;
      if(run===node&&offset<=word.index!+word[0].length)
        return offset<word.index!?Math.min(index,at+offset-last):index+offset-word.index!;
      at=index+word[0].length;
      last=word.index!+word[0].length;
    }
    if(run===node&&last)return at;
  }
}

class HtmlWidget extends WidgetType {
  constructor(readonly html: string,readonly start:number) {
    super();
  }
  eq(o: HtmlWidget) {
    return o.html === this.html&&o.start===this.start;
  }
  toDOM(view:EditorView) {
    const d = view.dom.ownerDocument.createElement('div');
    d.className = 'cm-block prose';
    d.dataset.start = String(this.start);
    d.innerHTML = this.html;
    // A rendered row skips Markdown's separator. Place the caret in the
    // clicked column, even when several adjacent cells are empty.
    d.onmousedown=e=>{
      const target=e.target as Element;
      const cell=target.closest<HTMLTableCellElement>('td,th');
      if(view.state.readOnly||!cell||cell.closest('table')?.parentElement!==d||
          e.button!==0||target.closest('a,input,button'))return;
      const doc=view.state.doc;
      const row=(cell.parentElement as HTMLTableRowElement).rowIndex;
      const index=doc.lineAt(this.start).number+row+(row?1:0);
      if(index>doc.lines)return;
      const {from,text}=doc.line(index);
      const pipes=Array.from(text.matchAll(/(?<!\\)\|/g),m=>m.index!);
      if(!text.trimStart().startsWith('|'))pipes.unshift(-1);
      const left=pipes[cell.cellIndex];
      if(left===undefined)return;
      const value=text.slice(left+1,pipes[cell.cellIndex+1]);
      const anchor=from+left+1+(clickedOffset(cell,e,value)??(value.trimEnd().length||value.length));
      previewPress.set(e,anchor);
    };
    return d;
  }
  ignoreEvent() {
    return false;
  }
}

// Map the first press before CodeMirror replaces a table or callout with editable lines.
// Let CodeMirror manage dragging, scrolling and mouse capture from that point.
const previewPress=new WeakMap<Event,number>();
const previewSelection=EditorView.mouseSelectionStyle.of((view,press)=>{
  const pos=previewPress.get(press);
  if(pos===undefined)return null;
  let start=pos,anchor=view.state.selection.main.anchor;
  return {
    update(u){
      if(u.docChanged){
        start=u.changes.mapPos(start);
        anchor=u.changes.mapPos(anchor);
      }
    },
    get(event,extend){
      const head=event===press?start:view.posAtCoords({x:event.clientX,y:event.clientY},false);
      if(extend)return EditorSelection.single(anchor,head);
      if(press.detail===2){
        const a=view.state.wordAt(start),b=view.state.wordAt(head);
        if(a&&b)return head<start?EditorSelection.single(a.to,b.from):EditorSelection.single(a.from,b.to);
      }
      if(press.detail===3){
        const a=view.state.doc.lineAt(start),b=view.state.doc.lineAt(head);
        return head<start?EditorSelection.single(a.to,b.from):EditorSelection.single(a.from,b.to);
      }
      return EditorSelection.single(start,head);
    }
  };
});

// A callout is one visual block until its Markdown intersects the selection.
class CalloutWidget extends WidgetType {
  constructor(readonly html:string, readonly from:number, readonly to:number, readonly onTv?:()=>void, /** Shown while nothing is written in it. */ readonly hint=''){super()}
  eq(other:CalloutWidget){
    return other.from===this.from && other.to===this.to && other.html===this.html && other.hint===this.hint;
  }
  toDOM(view:EditorView){
    const doc=view.dom.ownerDocument;
    const block=doc.createElement('div');
    block.className='cm-rendered-callout prose';
    block.dataset.start=String(this.from);
    block.dataset.end=String(this.to);
    block.innerHTML=this.html;
    if(this.hint){
      const words=doc.createElement('p');
      words.className='callout-hint';
      words.textContent=this.hint;
      block.querySelector('.callout-body')?.replaceChildren(words);
      block.querySelector('details')?.setAttribute('open','');
    }
    if(this.onTv)block.append(tvButton(this.onTv));
    block.onmousedown=e=>{
      const target=e.target as Element;
      if(view.state.readOnly||e.button!==0||target.closest('summary,a,button,input'))return;
      const source=view.state.sliceDoc(this.from,this.to);
      const body=block.querySelector('.callout-body');
      const offset=body?clickedOffset(body,e,source,source.indexOf('\n')+1):undefined;
      const anchor=offset===undefined?this.to:this.from+offset;
      if(!this.hint){
        previewPress.set(e,anchor);
        return;
      }
      e.preventDefault();
      // Focus is noticed a moment later, and until then typing would land outside the callout.
      if(this.hint&&/^> +%%\? /m.test(source)){
        view.focus();
        view.dispatch({effects:setFocus.of(true),selection:{anchor:this.from+source.indexOf('%%?'),head:this.to}});
        return;
      }
      const bare=this.hint&&!source.includes('\n');
      view.focus();
      view.dispatch({effects:setFocus.of(true),selection:{anchor:bare?this.to+3:anchor},changes:bare?{from:this.to,insert:'\n> '}:undefined});
    };
    return block;
  }
  ignoreEvent(e:Event){
    if(previewPress.has(e)||e.type==='contextmenu')return false;
    // Let the editor's delegated link handler open wiki links in either pane.
    return !(e.target as Element).closest?.('a.wikilink');
  }
}

class RuleWidget extends WidgetType {
  toDOM() {
    const d = document.createElement('span');
    d.className = 'cm-rule';
    return d;
  }
  eq() {
    return true;
  }
}

const hide = Decoration.replace({});
const REPLACES = new WeakSet<Decoration>();
const rep = (d: Decoration) => (REPLACES.add(d), d);
REPLACES.add(hide);
const hideAt = (from: number, to: number) => hide.range(from, to);
const line = (cls: string) => Decoration.line({ class: cls });
const mark = (cls: string, attrs?: Record<string, string>) => Decoration.mark({ class: cls, attributes: attrs });

function build(state: EditorState, opts: LiveOptions, cache: Map<string,string>): DecorationSet {
  const focused = !state.readOnly && !!state.field(focusField, false);
  const doc = state.doc;
  const decos: Range<Decoration>[] = [];
  const sel = state.selection.main;
  // Lines the caret (or selection) touches show raw Markdown.
  const activeFrom = focused ? doc.lineAt(sel.from).number : -1;
  const activeTo = focused ? doc.lineAt(sel.to).number : -1;
  const isActive = (pos: number) => {
    const n = doc.lineAt(pos).number;
    return n >= activeFrom && n <= activeTo;
  };
  const rangeActive = (from: number, to: number) => focused && sel.from <= to && sel.to >= from;

  const tree = ensureSyntaxTree(state, doc.length, 200);
  const blockRanges: [number, number][] = [];
  const party=opts.party?.();
  const reviewLines=new Set<number>();
  const fences=new Set<number>();
  if(party)for(const h of state.field(outline)){
    if(!/^party review$/i.test(h.text))continue;
    const entries=reviewEntries(doc,h);
    for(const e of entries){
      reviewLines.add(e.start);
      const page=party.find(p=>p.title.toLowerCase()===e.title.toLowerCase());
      const portrait=new Portrait(e.label,page?.banner?opts.asset(page.banner):'');
      decos.push(line('cm-review-head').range(e.start),Decoration.widget({widget:portrait,side:-1}).range(e.start));
      if(e.prefix&&!isActive(e.start))decos.push(hideAt(e.start,e.start+e.prefix));
      for(const {start,indent,label} of e.details){
        decos.push(line('cm-review-detail').range(start));
        if(indent&&!isActive(start))decos.push(hideAt(start,start+indent));
        if(label)decos.push(mark('cm-review-label').range(start+indent,start+indent+label));
      }
    }
    const change=!state.readOnly&&addReviewMembers(doc,h,entries,party.map(p=>p.title));
    if(change)decos.push(Decoration.widget({widget:new AddParty(change),side:-1}).range(h.body));
  }
  tree?.iterate({
    enter: (n) => {
      const name = n.name;
      const h = /^ATXHeading(\d)$/.exec(name);
      if (h) {
        decos.push(line(`cm-h cm-h${h[1]}`).range(doc.lineAt(n.from).from));
        return;
      }
      if (name === 'HeaderMark' && !rangeActive(n.from,n.to)) {
        const after = doc.sliceString(n.to, n.to + 1) === ' ' ? n.to + 1 : n.to;
        if (doc.lineAt(n.from).from === n.from) decos.push(hideAt(n.from, after));
        return;
      }
      if (name === 'Emphasis') decos.push(mark('cm-em').range(n.from, n.to));
      if (name === 'StrongEmphasis') decos.push(mark('cm-strong').range(n.from, n.to));
      if (name === 'Strikethrough') decos.push(mark('cm-strike').range(n.from, n.to));
      if ((name === 'EmphasisMark' || name === 'StrikethroughMark') &&
          (!sel.empty || !rangeActive(n.node.parent!.from, n.node.parent!.to))) {
        decos.push(hideAt(n.from, n.to));
        return;
      }
      if (name === 'InlineCode') decos.push(mark('cm-code').range(n.from, n.to));
      if (name === 'CodeMark' && n.node.parent?.name === 'InlineCode' && !rangeActive(n.node.parent.from, n.node.parent.to)) decos.push(hideAt(n.from, n.to));
      if (name === 'FencedCode') {
        const source=party?doc.sliceString(n.from,n.to):'';
        const data=party&&opts.mountBlock&&!rangeActive(n.from,n.to)&&doc.lineAt(n.from).from===n.from&&sessionBlock(source);
        if(data&&opts.mountBlock){
          // Earlier stock sessions contained two unused encounter slots. Keep their
          // source editable while the cursor is inside, without drawing empty cards.
          const unused=/^```encounter\nname: (Scene 1|Final fight)\ncreatures:\n  - 1: *\n```$/.test(source);
          const widget=unused?undefined:new SessionWidget(source,n.from,data,opts.mountBlock,state.readOnly);
          decos.push(rep(Decoration.replace({widget,block:true})).range(n.from,n.to));
        }
        for (let p = n.from; p <= n.to; ) {
          const l = doc.lineAt(p);
          fences.add(l.from);
          if(!data)decos.push(line('cm-fence').range(l.from));
          p = l.to + 1;
        }
        return false;
      }
      if (name === 'ListMark') {
        const start=doc.lineAt(n.from).from;
        if(reviewLines.has(start))return;
        if(n.from===start&&/^[-*+]$/.test(doc.sliceString(n.from,n.to)))decos.push(line('cm-list-item').range(start));
        if(rangeActive(n.from,n.to))return;
        const text = doc.sliceString(n.from, n.to);
        const next = doc.sliceString(n.to, n.to + 4);
        if (/^[-*+]$/.test(text) && !/^ \[[ xX]\]/.test(next)) decos.push(rep(Decoration.replace({ widget: new BulletWidget() })).range(n.from, n.to));
        else if (/^[-*+]$/.test(text)) decos.push(hideAt(n.from, n.to + 1));
      }
      if (name === 'TaskMarker') {
        const checked = /x/i.test(doc.sliceString(n.from, n.to));
        if (!isActive(n.from)) decos.push(rep(Decoration.replace({ widget: new CheckWidget(checked, n.from, state.readOnly) })).range(n.from, n.to));
        if (checked) decos.push(line('cm-done').range(doc.lineAt(n.from).from));
      }
      if (name === 'HorizontalRule' && !isActive(n.from)) decos.push(rep(Decoration.replace({ widget: new RuleWidget() })).range(n.from, n.to));
      if (name === 'Table') {
        if (!rangeActive(n.from, n.to)) blockRanges.push([n.from, n.to]);
        return false;
      }
      if (name === 'URL' && n.node.parent?.name === 'Link') decos.push(mark('cm-url').range(n.from, n.to));
    },
  });

  // Line-based syntax the Markdown parser doesn't know: callouts, prompts, wikilinks, embeds.
  let callout: string | null = null;
  for (let i = 1; i <= doc.lines; i++) {
    const l = doc.line(i);
    if(fences.has(l.from)){callout=null;continue}
    const t = l.text;
    const active = i >= activeFrom && i <= activeTo;
    if(active)decos.push(line('cm-writing').range(l.from));
    if(/^>?\s*$/.test(t))decos.push(line('cm-blank').range(l.from));
    const isCode=(offset:number)=>{
      let node=tree?.resolveInner(l.from+offset,1);
      while(node){
        if(['InlineCode','URL','CodeBlock','HTMLTag'].includes(node.name))return true;
        node=node.parent??undefined;
      }
      return false;
    };
    const spans=[...highlights(t)].filter(s=>!isCode(s.from));
    for(const s of spans){
      decos.push(mark('note-highlight tone-'+s.tone).range(l.from+s.start,l.from+s.end));
      if(!sel.empty||!rangeActive(l.from+s.from,l.from+s.to)){
        decos.push(hideAt(l.from+s.from,l.from+s.start),hideAt(l.from+s.end,l.from+s.to));
      }
    }
    const plain=(offset:number)=>!isCode(offset)&&!spans.some(s=>offset>=s.from&&offset<s.to);
    for(const s of tableAmounts(t)){
      if(plain(s.from))decos.push(mark('note-'+s.kind).range(l.from+s.from,l.from+s.to));
    }
    for(const m of difficultyChecks(t)){
      const start=l.from+m.index!;
      if(plain(m.index!))decos.push(mark('cm-dc').range(start,start+m[0].length));
    }
    if(!active){
      if(party)for(const m of t.matchAll(/\[\[\]\]/g)){
        const start=l.from+m.index!;
        decos.push(state.readOnly?hideAt(start,start+4):rep(Decoration.replace({widget:new LinkSlot(start)})).range(start,start+4));
      }
    }
    const head = /^(> ?)\[!([\w-]+)\]([+-]?) ?(.*)$/.exec(t);
    if (head) {
      callout = calloutKind(head[2]);
      decos.push(line(`cm-callout cm-callout-head cm-callout-${callout}`).range(l.from));
      if (!active) decos.push(hideAt(l.from, l.from + head[1].length + head[2].length + 3 + head[3].length + (t.charAt(head[1].length + head[2].length + 3 + head[3].length) === ' ' ? 1 : 0)));
      if (!head[4] && !active) decos.push(Decoration.widget({ widget: new (class extends WidgetType {
        toDOM() {
          const s = document.createElement('span');
          s.className = 'cm-callout-name';
          s.textContent = head![2].charAt(0).toUpperCase() + head![2].slice(1).replaceAll('-', ' ');
          return s;
        }
      })(), side: 1 }).range(l.to));
    } else if (/^> ?/.test(t)) {
      decos.push(line(callout ? `cm-callout cm-callout-${callout}` : 'cm-quote').range(l.from));
      const m = /^> ?/.exec(t)!;
      // Keep the quote prefix out of the way while selecting or typing in the body.
      if (!active || (callout && t.length>m[0].length &&
        (sel.from>=l.from+m[0].length || (!sel.empty && sel.from<l.from && sel.to>=l.from+m[0].length))))
        decos.push(hideAt(l.from, l.from + m[0].length));
    } else callout = null;

    if(callout&&quotedPrompt.test(t)){
      // Keep the selection in the underlying Markdown so typing replaces
      // the prompt in one undoable edit. The caret sits after the quote.
      decos.push(hideAt(l.from+t.indexOf('%%?'),l.to));
      continue;
    }
    const prompt = /^%%\?\s?(.*?)\s?%%\s*$/.exec(t);
    if (prompt) {
      const editing=active&&!(sel.from===l.from&&sel.to===l.to);
      decos.push(line(editing?'cm-prompt':'cm-prompt cm-hint').range(l.from));
      if (!editing) {
        const open = t.indexOf(prompt[1]);
        decos.push(hideAt(l.from, l.from + open));
        decos.push(hideAt(l.from + open + prompt[1].length, l.to));
      }
      continue;
    }
    for (const m of t.matchAll(/%%\s?([^%]*?)\s?%%/g)) {
      const from = l.from + m.index!;
      const to = from + m[0].length;
      decos.push(mark('cm-comment').range(from, to));
      if (!rangeActive(from, to)) {
        const open = m[0].indexOf(m[1]);
        decos.push(hideAt(from, from + open));
        decos.push(hideAt(from + open + m[1].length, to));
      }
    }

    for (const m of t.matchAll(/(!?)\[\[([^\]|#]+)(#[^\]|]*)?(?:\|([^\]]*))?\]\]/g)) {
      const from = l.from + m.index!;
      const to = from + m[0].length;
      const title = m[2].trim();
      const isEmbed = m[1] === '!';
      const here = rangeActive(from, to);
      if (isEmbed && !active && t.trim() === m[0]) {
        if (IMAGE.test(title)) decos.push(rep(Decoration.replace({ widget: new ImageWidget(opts.asset(title), /^\d+$/.test(m[4] ?? '') ? m[4]! : '', opts.onTv) })).range(from, to));
        else blockRanges.push([from, to]);
        continue;
      }
      const cls = `cm-wikilink${opts.exists(title) ? '' : ' cm-unresolved'}`;
      if (here) {
        decos.push(mark(cls, { 'data-title': title }).range(from, to));
      } else {
        const labelFrom = m[4] !== undefined ? to - 2 - m[4].length : from + m[1].length + 2;
        const labelTo = m[4] !== undefined ? to - 2 : from + m[1].length + 2 + m[2].length + (m[3]?.length ?? 0);
        decos.push(hideAt(from, labelFrom));
        decos.push(mark(cls, { 'data-title': title }).range(labelFrom, labelTo));
        decos.push(hideAt(labelTo, to));
      }
    }
  }

  for (const [from, to] of blockRanges) {
    const a = doc.lineAt(from).from;
    const b = doc.lineAt(to).to;
    decos.push(rep(Decoration.replace({ widget: new HtmlWidget(opts.renderBlock(doc.sliceString(a, b)),a), block: true })).range(a, b));
  }

  const previews=noteCallouts(doc.toString(),true).filter(c=>!rangeActive(c.start,c.start+c.body.length));
  const retained=new Set<string>();
  for(const {start,body,kind} of previews){
    const end=start+body.length;
    // Avoid parsing and sanitising every unchanged callout on each keystroke.
    // Linked notes and embeds can change independently of the current note.
    const html=cache.get(body)??opts.renderBlock(body);
    if(!body.includes('[[')){
      cache.set(body,html);
      retained.add(body);
    }
    const lines=body.split('\n').slice(1);
    const prompt=lines.length===1?quotedPrompt.exec(lines[0])?.[1]:undefined;
    const blank=!lines.some(l=>l.slice(1).trim());
    const widget=new CalloutWidget(html,start,end,!blank&&kind==='handout'&&opts.onTv?()=>opts.onTv?.({callout:body}):undefined,prompt||(blank?calloutHint(kind,body):''));
    decos.push(Decoration.replace({widget,block:true}).range(start,end));
  }

  for(const body of cache.keys())if(!retained.has(body))cache.delete(body);
  decos.sort((x, y) => x.from - y.from || x.to - y.to);
  const out: Range<Decoration>[] = [];
  let last = -1;
  let preview=0;
  for (const d of decos) {
    while(preview<previews.length&&previews[preview].start+previews[preview].body.length<d.from)preview++;
    if(previews[preview]?.start<=d.from && !(d.value.spec.widget instanceof CalloutWidget))continue;
    if (REPLACES.has(d.value)) {
      if (d.from < last || d.from === d.to && d.from < last) continue;
      last = d.to;
    }
    out.push(d);
  }
  return Decoration.set(out, true);
}

export const setFocus = StateEffect.define<boolean>();
export const focusField = StateField.define<boolean>({
  create: () => false,
  update(v, tr) {
    for (const e of tr.effects) if (e.is(setFocus)) v = e.value;
    return v;
  },
});

export function livePreview(opts: LiveOptions) {
  const cache=new Map<string,string>();
  const field = StateField.define<DecorationSet>({
    create: (s) => build(s, opts, cache),
    update(value, tr) {
      if (tr.docChanged || tr.selection || tr.effects.length || tr.reconfigured) return build(tr.state, opts, cache);
      return value;
    },
    provide: (f) => EditorView.decorations.from(f),
  });
  return [
    focusField,
    previewSelection,
    field,
    EditorView.focusChangeEffect.of((_s, focusing) => setFocus.of(focusing)),
  ];
}
