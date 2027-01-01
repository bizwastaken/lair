<script lang="ts">
  // The page body: always editable, Obsidian-style live preview.
  // Type [[ to link a page, / at the start of a line for blocks.
  import { mount,unmount,onMount } from 'svelte';
  import QuestBoard from './QuestBoard.svelte';
  import SessionEncounters from '../tools/SessionEncounters.svelte';
  import {compendium} from '../tools/compendium.svelte';
  import {sceneBasics} from './sessionLayout';
  import {headingTools,reveal,foldSections} from './headingTools';
  import { Annotation, Compartment, EditorState, Prec, StateEffect } from '@codemirror/state';
  import { EditorView, keymap, placeholder as ph } from '@codemirror/view';
  import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
  import { markdown, markdownLanguage, markdownKeymap } from '@codemirror/lang-markdown';
  import { syntaxHighlighting, HighlightStyle,syntaxTree } from '@codemirror/language';
  import { acceptCompletion,closeBrackets,closeBracketsKeymap,startCompletion,autocompletion, type CompletionContext, type Completion } from '@codemirror/autocomplete';
  import { tags as t } from '@lezer/highlight';
  import {tones} from '../noteHighlights';
  import { calloutBlocks, noteCallouts, calloutPaste } from '../callouts';
  import { app } from '../store.svelte';
  import type {PageSummary} from '../types';
  import { api } from '../api';
  import { extractLinks, unlinkable } from '../links';
  import { pastedPictures, pictureLines, preparePicture } from './pastePicture';
  import {isolateHistory} from '@codemirror/commands';
  import {showTooltip,tooltips} from '@codemirror/view';
  import EditorPicker from './EditorPicker.svelte';
  let picker:EditorPicker;
  import SelectionBar from './SelectionBar.svelte';
  import {format,type Action} from './format';
  import { livePreview,focusField,clickedOffset } from './livePreview';
  import { rememberEditor } from './insertPoint';
  import { addTableColumn, addTableRow, routeColumns } from './tableColumns';
  import { linkMenu, showMenu } from '../contextmenu.svelte';
  import { tv } from '../../modules/vtt/tv.svelte';
  import { handoutOf } from '../handout';
  import { undo, redo, undoDepth, redoDepth } from '@codemirror/commands';


  // One transaction for the toolbar, keyboard shortcuts and right-click actions.
  function apply(v:EditorView,action:Action,state=v.state){
    if(v.state.readOnly||v.state.doc!==state.doc||!v.dom.isConnected)return false;
    if(action==='highlight'||typeof action==='object'&&'highlight' in action){
      const {from,to}=state.selection.main;
      let blocked=false;
      syntaxTree(state).iterate({from,to,enter(node){
        if(['FencedCode','CodeBlock','InlineCode','URL','HTMLTag'].includes(node.name)&&node.from<to&&node.to>from)blocked=true;
      }});
      if(blocked){
        app.notify('Select text outside code and web addresses to highlight it.');
        return false;
      }
    }
    if(typeof action==='object'&&'callout' in action){
      const {from,to}=state.selection.main;
      let blocked=false;
      syntaxTree(state).iterate({from,to,enter(node){
        if(['FencedCode','CodeBlock','Table'].includes(node.name)&&node.from<=to&&node.to>from)blocked=true;
      }});
      if(blocked){
        app.notify('Choose text outside a code block or table to create a callout.');
        return false;
      }
    }
    const edit=format(state.doc,state.selection.main,action);
    if(!edit)return false;
    const {from,to,insert,anchor,head}=edit;
    v.dispatch({changes:{from,to,insert},selection:{anchor,head},annotations:isolateHistory.of('full'),scrollIntoView:true});
    v.focus();
    return true;
  }

  const selectionBar=showTooltip.compute(['selection','doc',focusField,EditorState.readOnly],state=>{
    const {from,to,empty}=state.selection.main;
    if(!app.prefs.formatBar||empty||!state.field(focusField)||state.readOnly||to-from>16000)return null;
    const text=state.sliceDoc(from,to);
    if(!text.trim()||/^%%\?.*%%\s*$/.test(text))return null;
    // Skip the toolbar when no inline or line action is available.
    if((text.includes('\n')||text.startsWith('>'))&&!format(state.doc,state.selection.main,'task')&&
       !format(state.doc,state.selection.main,'highlight'))return null;
    return {pos:from,above:true,create(v){
      const dom=v.dom.ownerDocument.createElement('div');
      dom.className='format-tip';
      dom.onmousedown=e=>e.preventDefault();
      const run=(action:Action)=>{apply(v,action,state)};
      const component=mount(SelectionBar,{target:dom,props:{state,apply:run,
        pick:(kind,anchor)=>{void picker.open(kind,state.sliceDoc(from,to),anchor,run)}
      }});
      return {dom,offset:{x:0,y:8},destroy(){void unmount(component)}};
    }};
  });

  // Pictures are kept as files with the world, so the note stays small.
  async function addPictures(v:EditorView,files:File[]){
    if(!files.length)return;
    const world=app.worldPath,paths:string[]=[];
    try{
      for(const file of files){
        const {name,blob}=await preparePicture(file);
        if(world!==app.worldPath)return;
        paths.push(await api.addPicture(name,blob));
      }
    }catch{app.notify('Could not add that picture.','error')}
    if(!paths.length||v!==view||v.state.readOnly||world!==app.worldPath)return;
    const {from,to}=v.state.selection.main,{doc}=v.state;
    const insert=pictureLines(paths,doc.sliceString(doc.lineAt(from).from,from),doc.sliceString(to,doc.lineAt(to).to));
    v.dispatch({changes:{from,to,insert},selection:{anchor:from+insert.length},annotations:isolateHistory.of('full'),scrollIntoView:true,userEvent:'input.paste'});
  }

  function showOnTv(what:{src:string}|{callout:string}){
    if('src' in what)return tv.push({kind:'picture',src:what.src,title:''});
    const handout=handoutOf(what.callout);
    if(handout)tv.push({kind:'handout',...handout});
  }

  function pasteText(v:EditorView,input:string,allowDefault=false){
    const {doc,selection}=v.state;
    const text=doc.lineAt(selection.main.from).text.startsWith('>')?
      calloutPaste(doc.toString(),selection.main,input):input;
    if(allowDefault&&text===input)return false;
    v.dispatch(v.state.replaceSelection(text),{userEvent:'input.paste',scrollIntoView:true,annotations:isolateHistory.of('full')});
    return true;
  }

  function editorMenu(e: MouseEvent, v: EditorView) {
    const link = (e.target as HTMLElement).closest('.cm-wikilink') as HTMLElement | null;
    if (link?.dataset.title) {
      showMenu(e, linkMenu(link.dataset.title,false));
      return true;
    }
    const target=e.target as HTMLElement;
    const rendered=target.closest('table')?.closest<HTMLElement>('.cm-block[data-start]');
    const tableAt=rendered?Number(rendered.dataset.start):v.posAtCoords({x:e.clientX,y:e.clientY});
    const column=tableAt==null?null:addTableColumn(v.state,tableAt);
    const row=tableAt==null?null:addTableRow(v.state,tableAt);
    const block=target.closest<HTMLElement>('.cm-rendered-callout');
    const line=target.closest('.cm-line.cm-callout');
    const at=block?Number(block.dataset.start):line?v.posAtDOM(line):null;
    const callout=at===null?undefined:noteCallouts(v.state.doc.toString(),true).find(c=>c.start<=at&&c.start+c.body.length>=at);
    const sel = v.state.selection.main;
    if (sel.empty || (callout && (sel.to<callout.start||sel.from>callout.start+callout.body.length))) {
      if(block&&callout){
        const body=block.querySelector('.callout-body');
        const offset=body&&clickedOffset(body,e,callout.body,callout.body.indexOf('\n')+1);
        const prompt=callout.body.indexOf('\n> %%? ');
        const end=callout.start+callout.body.length;
        v.dispatch({selection:prompt>=0&&block.querySelector('.callout-hint')
          ?{anchor:callout.start+prompt+3,head:end}
          :{anchor:callout.start+(offset??callout.body.length)}});
      }else{
        const pos=v.posAtCoords({x:e.clientX,y:e.clientY});
        if(pos!=null)v.dispatch({selection:{anchor:pos}});
      }
    }
    const state=v.state;
    const has = !state.selection.main.empty;
    const command=(label:string,icon:string,action:Action,hint?:string)=>({
      label,icon,hint,disabled:!format(state.doc,state.selection.main,action),run:()=>{apply(v,action,state)}
    });
    const highlight=format(state.doc,state.selection.main,'highlight');
    const selected = () => v.state.sliceDoc(v.state.selection.main.from, v.state.selection.main.to);
    const clipboard = v.dom.ownerDocument.defaultView!.navigator.clipboard;
    const insert = (b: { label: string; text: string; cursor?: number }) => ({ label: b.label, run: () => insertBlock(b.text, false, b.cursor) });
    showMenu(e, [
      ...(column?[{label:'Add column',icon:'columns-2',run:()=>{
        if(v.state.doc!==state.doc)return;
        v.dispatch({...column,userEvent:'input',scrollIntoView:true});
        const table=v.dom.querySelector(`.cm-table[data-start="${column.changes.from}"]`);
        table?.querySelector<HTMLElement>('thead th:last-child')?.focus();
      }}]:[]),
      ...(row?[{label:'Add row',icon:'list-plus',run:()=>{
        if(v.state.doc!==state.doc)return;
        v.dispatch({changes:row.changes,userEvent:'input',scrollIntoView:true});
        v.dom.querySelector<HTMLElement>(`.cm-table[data-start="${row.start}"] tbody tr:last-child td`)?.focus();
      }}]:[]),
      ...(callout?[{label:'Select callout',icon:'message-square',run:()=>{
        if(v.state.doc!==state.doc)return;
        v.dispatch({selection:{anchor:callout.start,head:callout.start+callout.body.length},userEvent:'select'});
        v.focus();
      }}]:[]),
      { quick: [
      { label: 'Cut', icon: 'scissors', disabled: !has, run: async () => { await clipboard.writeText(selected()); v.dispatch(v.state.replaceSelection('')); v.focus(); } },
      { label: 'Copy', icon: 'copy', disabled: !has, run: async () => { await clipboard.writeText(selected()); v.focus(); } },
      {
        label: 'Paste', icon: 'clipboard-paste',
        run: async () => {
          try {
            const text = await clipboard.readText();
            if(v!==view||v.state.readOnly||v.state.doc!==state.doc)return;
            if (text) pasteText(v,text);
            else {
              const files: File[] = [];
              for (const item of await clipboard.read()) {
                const type = item.types.find((t) => t.startsWith('image/'));
                if (type) files.push(new File([await item.getType(type)], '', { type }));
              }
              await addPictures(v, files);
            }
          } catch {
            app.notify('Press Ctrl V to paste here.');
          }
          v.focus();
        },
      },
      { label: 'Undo', icon: 'undo-2', disabled: !undoDepth(state), run: () => void undo(v) },
      { label: 'Redo', icon: 'redo-2', disabled: !redoDepth(state), run: () => void redo(v) },
      ] },
      { sep: true },
      ...(highlight?[{label:'Highlight',icon:'highlighter',sub:[
        ...tones.map(tone=>{
          const active=!!format(state.doc,state.selection.main,{highlight:tone})?.removing;
          return {...command(tone[0].toUpperCase()+tone.slice(1),'highlighter',{highlight:tone}),on:active,disabled:active};
        }),
        ...(highlight.removing?[command('Remove highlight','x','highlight')]:[])
      ]}]:[]),
      command('Link to a page','link','link','[[ ]]'),
      command('Make secret','eye-closed',{callout:calloutBlocks[0].text},'DM only'),
      command('Read aloud','book-open',{callout:calloutBlocks[1].text}),
      ...(reviewParty?[{label:'Add encounter',icon:'swords',run:()=>insertBlock(encounter,false,encounter.lastIndexOf('\n'))}]:[]),
      { sep: true },
      { label: 'Style', icon: 'bold', sub: [
        command('Bold','bold','bold','Ctrl B'),
        command('Italic','italic','italic','Ctrl I'),
        command('Heading','heading-2','heading'),
        command('Checklist','list-checks','task'),
      ] },
      // The ones made for play. The rest are in the callout button and under /.
      { label: 'Callout', icon: 'message-square', sub: calloutBlocks.slice(0, 19).map(b => ({ label: b.label, disabled: !format(state.doc,state.selection.main,{callout:b.text}), run: () => { apply(v,{callout:b.text},state); } })) },
      { label: 'Insert', icon: 'plus', sub: BLOCKS.filter(b => !calloutBlocks.includes(b as typeof calloutBlocks[number]) && !b.text.endsWith('[[')).map(insert) },
    ]);
    return true;
  }

  let {
    value = $bindable(''),
    oninput,
    placeholder = 'Start writing. Type [[ to link a page, or / for headings, secrets, checklists and more.',
    renderBlock,
    onopen,
    locked=false,
    reviewParty,
    routes,initialFolds,
    pageId='',
  }: {
    routes?:import('./TableWidget').RouteNavigation;
    initialFolds?:{starts:number[];keep:number};
    pageId?:string;
    reviewParty?:PageSummary[];
    locked?: boolean;
    value?: string;
    oninput?: () => void;
    placeholder?: string;
    renderBlock: (md: string) => string;
    onopen: (title: string, e: MouseEvent) => void;
  } = $props();

  let host: HTMLDivElement;
  let view: EditorView | undefined;

  const encounter='```encounter\nname: Encounter\ncreatures:\n  - 1: \n```';
  const BLOCKS = [
    { label: 'Heading', detail: 'Section title', text: '## ' },
    { label: 'Subheading', detail: 'Smaller title', text: '### ' },
    { label: 'Bullet list', detail: 'Simple list', text: '- ' },
    { label: 'Checklist', detail: 'Secrets, clues, to-dos', text: '- [ ] ' },
    { label: 'Numbered list', detail: 'Ordered steps', text: '1. ' },
    { label: 'Link a note', detail: 'Search this campaign', text: '[[' },
    { label: 'Quote', detail: 'Dialogue or a passage', text: '> ' },
    { label: 'Roll table', detail: 'Four outcomes', text: '| d4 | Result |\n| --- | --- |\n| 1 |  |\n| 2 |  |\n| 3 |  |\n| 4 |  |', cursor: 36 },
    ...calloutBlocks,
    { label: 'Scene outline', detail: 'Description, people and things to notice', text: '## Scene\n\n'+sceneBasics, cursor: 8 },
    { label: 'Embed a page', detail: 'Show another page here', text: '![[' },
    { label: 'Route columns', detail: 'Use Next: Scene title in each column to link routes', cursor: 2, text: routeColumns },
    { label: 'Table', detail: 'Two columns', cursor: 2, text: '| | |\n| --- | --- |\n| | |\n' },
    { label: 'Divider', detail: 'Horizontal line', text: '---\n' },
  ];

  function complete(ctx: CompletionContext) {
    const creature=reviewParty&&ctx.matchBefore(/^\s*- +\d+: *[^\n]*/);
    const fence=creature&&syntaxTree(ctx.state).resolveInner(ctx.pos,-1).parent;
    if(creature&&fence?.name==='FencedCode'&&ctx.state.doc.lineAt(fence.from).text==='```encounter'){
      const prefix=creature.text.match(/^\s*- +\d+: */)![0];
      const term=creature.text.slice(prefix.length);
      const matches=term?compendium.search(term,['monster']):compendium.entries.filter(e=>e.kind==='monster').slice(0,30);
      const names=[...new Set(matches.map(e=>e.name))];
      return {from:creature.from+prefix.length,options:names.map(label=>({label,detail:'Creature'})),filter:false};
    }
    const link = ctx.matchBefore(/\[\[[^\]\n]*/);
    if (link) {
      const q = link.text.slice(2).toLowerCase();
      const from = link.from + 2;
      const closes = ctx.state.sliceDoc(ctx.pos, ctx.pos + 2) === ']]';
      const opts: Completion[] = app.pages
        .filter((p) => p.title.toLowerCase().includes(q))
        // Names that start with what was typed, then the notes worked on lately.
        .sort((a, b) => Number(b.title.toLowerCase().startsWith(q)) - Number(a.title.toLowerCase().startsWith(q)) || b.updated - a.updated)
        .slice(0, 30)
        .map((p) => ({
          label: p.title,
          detail: app.typeById.get(p.type_id)?.name ?? '',
          apply: (v, _c, f, to) => v.dispatch({ changes: { from: f, to: closes ? to + 2 : to, insert: p.title + ']]' }, selection: { anchor: f + p.title.length + 2 } }),
        }));
      const title = link.text.slice(2).trim();
      if (title && !unlinkable(title) && !app.pageByTitle.has(title.toLowerCase()) && !/\.\w{3,4}$/.test(title)) opts.push({
        label: `Create “${title}”`,
        detail: 'New note',
        apply: (v, _c, f, to) => {
          v.dispatch({ changes: { from: f, to: closes ? to + 2 : to, insert: title + ']]' }, selection: { anchor: f + title.length + 2 } });
          void app.offerNote(title).then(() => { if (v.dom.isConnected) v.focus(); });
        },
      });
      return { from, options: opts, filter: false };
    }
    const line=ctx.state.doc.lineAt(ctx.pos);
    const slash=/^([ \t]*)\/([\w -]*)$/.exec(ctx.state.sliceDoc(line.from,ctx.pos));
    if(!slash)return null;
    const q=slash[2].trim().toLowerCase();
    const aliases:Record<string,string>={Heading:'h2 title',Subheading:'h3 title',Checklist:'task todo box',Secret:'dm hidden', 'Read aloud':'narration boxed', 'Link a note':'wiki page', 'Roll table':'dice', 'Skill check':'dc', 'Bullet list':'unordered'};
    const blocks=reviewParty?[...BLOCKS,{label:'Encounter tracker',detail:'Add creatures to a session',text:encounter,cursor:encounter.lastIndexOf('\n')}]:BLOCKS;
    const options:Completion[]=blocks.filter(b=>[b.label,b.detail,aliases[b.label]].join(' ').toLowerCase().includes(q))
      .sort((a,b)=>Number(b.label.toLowerCase().startsWith(q))-Number(a.label.toLowerCase().startsWith(q)))
      .map(b=>({
        label:b.label,detail:b.detail,
        apply:(v,_c,f,to)=>{
          const anchor=f+(('cursor' in b && b.cursor) || b.text.length);
          v.dispatch({changes:{from:f,to,insert:b.text},selection:{anchor},scrollIntoView:true});
          if(b.label==='Route columns'||b.label==='Table'){
            v.dom.querySelector<HTMLElement>(`.cm-table[data-start="${f}"] th`)?.focus();
          }
          if(b.text===encounter)void compendium.load().then(()=>{
            if(v.dom.isConnected&&v.hasFocus&&v.state.selection.main.head===anchor)startCompletion(v);
          });
          if(b.text.endsWith('[['))startCompletion(v);
        }
      }));
    return {from:line.from+slash[1].length,options,filter:false};
  }

  const highlight = HighlightStyle.define([
    { tag: t.heading, fontWeight: '700' },
    { tag: t.strong, fontWeight: '700' },
    { tag: t.emphasis, fontStyle: 'italic' },
    { tag: t.strikethrough, textDecoration: 'line-through' },
    { tag: t.monospace, fontFamily: 'ui-monospace, Consolas, monospace' },
    { tag: [t.processingInstruction, t.meta], color: 'var(--ink-4)' },
    { tag: t.url, color: 'var(--ink-3)' },
    { tag: t.link, color: 'var(--link)' },
  ]);

  const permissions=new Compartment();
  // Settings › Editor, applied to open notes as they change.
  const options=new Compartment();
  function editing(){
    const {spellcheck,autoPair}=app.prefs;
    return [
      EditorView.contentAttributes.of({spellcheck:String(spellcheck)}),
      autoPair?[closeBrackets(),markdownLanguage.data.of({closeBrackets:{brackets:['(','[','{','"','*','_','`']}}),keymap.of(closeBracketsKeymap)]:[]
    ];
  }
  $effect(()=>{
    const next=editing();
    view?.dispatch({effects:options.reconfigure(next)});
  });
  const external=Annotation.define<boolean>();
  function access(readOnly:boolean){
    return [
      EditorState.readOnly.of(readOnly),
      EditorView.editable.of(!readOnly),
      EditorState.changeFilter.of(tr=>!readOnly||!!tr.annotation(external))
    ];
  }

  $effect(()=>{
    const readOnly=locked;
    if(view&&view.state.readOnly!==readOnly)
      view.dispatch({effects:permissions.reconfigure(access(readOnly))});
  });

  onMount(() => {
    view = new EditorView({
      parent: host,
      state: EditorState.create({
        doc: value,
        extensions: [
          permissions.of(access(locked)),options.of(editing()),history(),headingTools,
          Prec.highest(keymap.of([{key:'Tab',run:acceptCompletion},{key:'Enter',run:acceptCompletion}])),
          selectionBar,
          tooltips({tooltipSpace:v=>{
            const pg=v.dom.closest('.pg');
            const bounds=pg?.getBoundingClientRect();
            const bar=pg?.querySelector('.crumbs')?.getBoundingClientRect();
            const win=v.dom.ownerDocument.defaultView!;
            return {left:Math.max(0,bounds?.left??0)+6,right:Math.min(win.innerWidth,bounds?.right??win.innerWidth)-6,
              top:Math.max(0,bar?.bottom??0)+3,bottom:Math.min(win.innerHeight,bounds?.bottom??win.innerHeight)-6};
          }}),
          EditorView.lineWrapping,
          markdown({ base: markdownLanguage }),
          syntaxHighlighting(highlight),
          keymap.of([{key:'Mod-Shift-h',run:v=>apply(v,'highlight')},{ key: 'Mod-b', run: (v) => apply(v,'bold') }, { key: 'Mod-i', run: (v) => apply(v,'italic') }, ...markdownKeymap, ...defaultKeymap, ...historyKeymap, indentWithTab]),
          autocompletion({ override: [complete], icons: false,activateOnTypingDelay:45,interactionDelay:20 }),
          ph(placeholder),
          livePreview({
            routes:()=>routes,
            party:()=>reviewParty,
            mountBlock:(target,data,edit)=>{
              const block=data==='quests'?mount(QuestBoard,{target}):mount(SessionEncounters,{target,props:{inline:data,reading:true,edit,pageId}});
              return ()=>{void unmount(block)};
            },
            exists: (title) => app.pageByTitle.has(title.toLowerCase()),
            asset: (src) => app.asset(src),
            renderBlock,
            onTv: app.moduleOn('vtt') ? showOnTv : undefined,
          }),
          EditorView.updateListener.of((u) => {
            if (u.docChanged && !u.transactions.some(tr=>tr.annotation(external))) {
              value = u.state.doc.toString();
              oninput?.();
            }
          }),
          EditorView.domEventHandlers({
            focus(_e, v) { rememberEditor(v); return false; },
            paste(e, v) {
              if(v.state.readOnly)return false;
              const files = pastedPictures(e.clipboardData);
              if (!files.length) {
                const text=e.clipboardData?.getData('text/plain');
                return text?pasteText(v,text,true):false;
              }
              e.preventDefault();
              void addPictures(v, files);
              return true;
            },
            contextmenu(e, v) {
              return !v.state.readOnly && editorMenu(e, v);
            },
            mousedown(e, v) {
              if (e.button !== 0) return false;
              const hint=(e.target as HTMLElement).closest('.cm-hint');
              if(hint&&!v.state.readOnly&&!e.shiftKey&&!e.metaKey&&!e.ctrlKey){
                const l=v.state.doc.lineAt(v.posAtDOM(hint));
                if(/^%%\?.*%%\s*$/.test(l.text)){
                  e.preventDefault();
                  v.dispatch({selection:{anchor:l.from,head:l.to},userEvent:'select.pointer'});
                  v.focus();
                  return true;
                }
              }
              const el = (e.target as HTMLElement).closest('.cm-wikilink, a.wikilink') as HTMLElement | null;
              if (!el) return false;
              const title = el.dataset.title ?? '';
              // Like Obsidian: a click opens the link, unless the cursor is already in it (brackets showing).
              let editingHere = false;
              try {
                const at = v.posAtDOM(el);
                const sel = v.state.selection.main;
                const ln = v.state.doc.lineAt(at);
                editingHere = v.hasFocus && sel.head >= ln.from && sel.head <= ln.to && !!(e.target as HTMLElement).closest('.cm-line')?.textContent?.includes('[[');
              } catch {
                editingHere = false;
              }
              if (e.ctrlKey || e.metaKey || !editingHere) {
                e.preventDefault();
                onopen(title, e);
                return true;
              }
              return false;
            },
          }),
        ],
      }),
    });
    if(initialFolds)foldSections(view,initialFolds.starts,initialFolds.keep);
    return () => view?.destroy();
  });

  // The body changed from outside (a template applied, a mention linked).
  $effect(() => {
    const v = value;
    const old=view?.state.doc.toString();
    if(!view||old===undefined||v===old)return;
    // Text added to the end leaves the caret where it is.
    const from=v.startsWith(old)?old.length:0;
    view.dispatch({ changes: { from, to: old.length, insert: v.slice(from) }, annotations:external.of(true) });
  });

  // A link changes its look once its note is made, renamed or deleted.
  const redraw=StateEffect.define<null>();
  const missing=$derived(extractLinks(value,{}).filter(t=>!app.pageByTitle.has(t)).join('|'));
  $effect(()=>{
    void missing;
    void reviewParty;
    void routes;
    view?.dispatch({effects:redraw.of(null)});
  });

  // A toolbar action inserts after the current line without replacing selected text.
  export function insertBlock(text:string,append=false,cursor=text.length){
    if(!view||view.state.readOnly)return;
    const {doc,selection}=view.state;
    const at=append?doc.length:doc.lineAt(selection.main.to).to;
    const before=doc.sliceString(0,at);
    const gap=before && !before.endsWith('\n') ?
      (text.startsWith('- [ ] ') && /^\s*- \[[ xX]\] /.test(doc.lineAt(at).text)?'\n':'\n\n') : '';
    const insert=gap+text;
    view.dispatch({changes:{from:at,insert},selection:{anchor:at+gap.length+cursor},scrollIntoView:true});
    view.focus();
  }

  export function insertLink(title:string, x:number, y:number){
    if(!view||view.state.readOnly)return;
    const pos=view.posAtCoords({x,y})??view.state.doc.length;
    const insert='[['+title+']]';
    view.dispatch({changes:{from:pos,insert},selection:{anchor:pos+insert.length}});
    view.focus();
  }

  export function foldSession(starts:number[]){if(view)foldSections(view,starts)}
  export function visibleStart(){
    if(!view)return 0;
    const bar=host.closest('.pg')?.querySelector('.session-jump');
    const top=(bar?.getBoundingClientRect().bottom??0)+30;
    return view.lineBlockAtHeight(Math.max(0,top-view.documentTop)).from;
  }
  export function jump(start:number,margin?:number){if(view)reveal(view,start,margin)}

  export function focus(at?:number) {
    if(view&&at!==undefined)view.dispatch({selection:{anchor:Math.min(at,view.state.doc.length)}});
    view?.focus();
  }
</script>

<EditorPicker bind:this={picker}/>
<div class="live" class:locked bind:this={host}></div>

<style>
  .live {
    min-height: 320px;
    padding-bottom: 120px;
    cursor: text;
  }
  .live :global(.cm-gutters){background:none;border:0;color:var(--ink-3);font:12px/inherit var(--font-ui);padding-right:12px}
  .live.locked :global(.cm-content){user-select:text}
  .live.locked :global(.cm-scroller:focus){outline:none}
  .live.locked :global(.cm-scroller:focus-visible){outline:1px solid var(--line-strong);outline-offset:3px}
  .live.locked :global(.cm-content){caret-color:transparent}
  .live :global(.cm-editor),.live :global(.cm-editor.cm-focused) {
    outline: none;
    font-family: var(--note-font);
    font-size: var(--note-size);
    color: var(--ink);
    background: transparent;
  }
  .live :global(.cm-scroller) {
    font-family: inherit;
    line-height: var(--note-leading);
    overflow: visible;
  }
  .live :global(.cm-content) {
    padding: 0;
    max-width: var(--text-width);
    caret-color: var(--accent);
  }
  .live :global(.cm-jump-target){outline:2px solid var(--accent);outline-offset:3px;border-radius:var(--radius-sm)}
  .live :global(.cm-line) {
    padding: 0;
  }
  /* A drawn selection sits behind opaque callouts. Native selection paints over the text. */
  .live :global(.cm-content::selection),
  .live :global(.cm-content *::selection) {
    color:var(--accent-ink);
    background:var(--accent);
    text-shadow:none;
  }
  .live :global(.cm-placeholder) {
    color: var(--ink-4);
    font-style: italic;
  }
  :global(html[data-headings=underline]) .live :global(.cm-line.cm-h:is(.cm-h2,.cm-h3)){
    padding-bottom:9px;
    border-bottom:2px solid color-mix(in srgb,currentColor 58%,transparent);
    font-size:1.48em;
    font-weight:600;
  }
  :global(html[data-headings=underline]) .live :global(.cm-h:is(.cm-h2,.cm-h3)::after){
    content:"";position:absolute;bottom:4px;left:0;width:85%;height:4px;
    background:currentColor;pointer-events:none;
  }
  :global(html[data-headings=underline]) .live :global(.cm-h.cm-h3::after){width:65%}
  .live :global(.cm-line.cm-list-item){padding-left:clamp(1.75em,3.5%,3.5em);text-indent:-1.2em}
  .live :global(.cm-list-item > *){text-indent:0}
  .live :global(.cm-session-block){white-space:normal;cursor:default}
  .live :global(.cm-link-slot){font:500 .88em var(--font-ui);color:var(--link);border-bottom:1px dashed currentColor}
  .live :global(.cm-add-party){margin-left:14px;vertical-align:middle;letter-spacing:normal;font:500 13px var(--font-ui)}
  .live :global(.cm-line.cm-review-head),.live :global(.cm-line.cm-review-detail){padding-left:48px}
  .live :global(.cm-line.cm-review-head){position:relative;padding-block:8px;min-height:46px}
  .live :global(.cm-line.cm-review-head:has(+ .cm-review-detail)){padding-bottom:0;min-height:0}
  .live :global(.cm-line.cm-review-detail){padding-bottom:6px}
  .live :global(:is(.cm-review-head,.cm-review-detail) + .cm-review-head){border-top:1px solid var(--line)}
  .live :global(.cm-review-portrait){
    position:absolute;left:2px;top:6px;display:grid;place-items:center;width:34px;height:34px;
    overflow:hidden;border-radius:50%;color:var(--accent);background:var(--accent-soft);font:600 13px var(--font-ui)
  }
  .live :global(.cm-review-portrait img){position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
  .live :global(.cm-review-head .cm-wikilink){font-weight:650}
  .live :global(.cm-review-label){color:var(--ink-2);font-style:italic}
  .live :global(.cm-h) {
    font-family: var(--font-display);
    font-weight: 500;
    line-height: 1.3;
  }
  .live :global(.cm-h1) {
    font-size: 1.875em;
    color: var(--h1);
    padding-top: 0.6em;
  }
  .live :global(.cm-h2) {
    font-size: 1.625em;
    letter-spacing:-.015em;
    color: var(--h2);
    padding-top: .6em;
    padding-bottom: 3px;
    border-bottom: 1px solid color-mix(in srgb,var(--accent) 22%,var(--line));
    margin-bottom: 0;
  }
  .live :global(.cm-h3) {
    font-weight: 600;
    font-size: 1.3125em;
    color: var(--h3);
    padding-top: .5em;
  }
  .live :global(.cm-h4) {
    font-family: var(--font-ui);
    font-weight: 650;
    font-size: 1em;
    color: var(--h4);
    padding-top: 0.5em;
  }
  .live :global(.cm-h5) {
    color: var(--h5);
  }
  .live :global(.cm-h6) {
    color: var(--h6);
  }
  .live :global(.cm-strong) {
    font-weight: 650;
    color: var(--ink);
  }
  .live :global(.cm-em) {
    font-style: italic;
  }
  .live :global(.cm-strike) {
    text-decoration: line-through;
    color: var(--ink-3);
  }
  .live :global(.cm-code) {
    font-family: ui-monospace, Consolas, monospace;
    font-size: 0.88em;
    color: var(--code);
    background: var(--bg-input);
    padding: 1px 4px;
  }
  .live :global(.cm-fence) {
    font-family: ui-monospace, Consolas, monospace;
    font-size: 14px;
    background: var(--bg-embed);
    padding: 0 12px;
  }
  .live :global(.cm-wikilink) {
    color: var(--link);
    cursor: pointer;
    text-decoration: underline;
    text-decoration-color: color-mix(in srgb, var(--link) 40%, transparent);
    text-underline-offset: 3px;
  }
  .live :global(.cm-unresolved) {
    color: var(--ink-3);
    text-decoration-style: dashed;
  }
  .live :global(.cm-bullet) {
    color:var(--accent);display:inline-block;font-size:.65em;width:1.4em;vertical-align:.14em
  }
  .live :global(.cm-check) {
    margin-right: 4px;
    cursor: pointer;
  }
  .live :global(.cm-done) {
    color: var(--ink-3);
  }
  .live :global(.cm-rule) {
    display: inline-block;
    width: 100%;
    height: 1px;
    background: var(--line-strong);
    vertical-align: middle;
  }
  .live :global(.cm-quote) {
    border-left: 2px solid var(--h3);
    padding-left: 14px !important;
    color: var(--ink-2);
    font-style: italic;
  }
  /* src/lib/callouts.css draws the callouts. */
  .live :global(.cm-callout.cm-h) {
    font-size: 1.18em;
  }
  /* Preserve soft line breaks as the preview becomes editable. */
  .live :global(.cm-rendered-callout .callout-body p){white-space:pre-line}
  .live :global(.cm-line.cm-callout:not(.cm-callout-head,.cm-callout-read-aloud)){line-height:1.5}
  /* The blank lines Markdown needs between things are a small gap, not a whole line. */
  .live :global(.cm-line.cm-blank:not(.cm-fence)) {
    line-height: 0.55;
  }
  /* Unless it holds the hint, or is the last line and about to be written on. */
  .live :global(.cm-line.cm-blank:has(.cm-placeholder)),
  .live :global(.cm-line.cm-blank.cm-writing:last-child) {
    line-height: inherit;
  }
  .live:not(.locked) :global(.cm-hint){cursor:text}
  .live:not(.locked) :global(.cm-hint:hover){background:var(--accent-soft)}
  .live :global(.cm-prompt) {
    color: var(--ink-4);
    font-style: italic;
    font-family: var(--font-display);
  }
  .live :global(.cm-comment) {
    color: var(--ink-4);
  }
  .live :global(.cm-img) {
    max-width: 100%;
    display: block;
  }
  .live :global(.cm-shot){position:relative;display:block;width:fit-content;max-width:100%;margin:6px 0}
  .live :global(.cm-rendered-callout){position:relative}
  .live :global(.show-tv){position:absolute;top:8px;right:8px;padding:4px 9px;font:600 12px var(--font-ui);color:var(--accent);background:var(--bg-raised);border:1px solid var(--line-strong);border-radius:var(--radius-sm);cursor:pointer}
  .live :global(.cm-rendered-callout > .show-tv){top:14px}
  .live :global(.cm-shot .show-tv){opacity:0}
  .live :global(.cm-shot:hover .show-tv),.live :global(.show-tv:focus-visible){opacity:1}
  .live.locked :global(.section-tools .grip){display:none}
  .live :global(.cm-rendered-callout){white-space:normal;padding:4px 0;line-height:1.5}
  .live :global(.cm-rendered-callout > .callout){margin:0}
  .live:not(.locked) :global(.cm-rendered-callout .callout-body){cursor:text}
  .live :global(.cm-block.prose > table){
    table-layout:fixed;white-space:normal;margin:.4em 0 .8em;font:inherit;
    border:1px solid var(--line-strong);background:var(--bg-raised)
  }
  .live :global(.cm-block.prose > table :is(td,th)){
    border:1px solid var(--line-strong);padding:.48em .85em;overflow-wrap:anywhere;
    height:2.65em;vertical-align:top;line-height:1.5
  }
  .live :global(.cm-block.prose > table th){
    color:var(--ink);background:var(--accent-soft);font-weight:650;border-bottom:2px solid var(--line-strong)
  }
  .live:not(.locked) :global(.cm-block.prose > table :is(td,th):hover){background:color-mix(in srgb,var(--accent) 12%,var(--bg-raised));outline:1px solid var(--accent);outline-offset:-1px}
  .live :global(.cm-block.prose.scene-routes > table){
    border-collapse:separate;border-spacing:10px 0;border:0;margin-inline:-10px;width:calc(100% + 20px);max-width:none;background:none
  }
  .live :global(.cm-block.prose.scene-routes > table td){background:var(--bg-raised);border-block:0;height:auto}
  .live :global(.cm-block.prose.scene-routes > table tr:last-child td){border-bottom:1px solid var(--line-strong);vertical-align:bottom}
  .live :global(.scene-routes button[data-route]){display:block;color:var(--accent);font:600 14px/1.6 var(--font-ui);padding:4px 0;text-align:left}
  .live :global(.scene-routes button[data-route]:hover){text-decoration:underline}
  .live :global(.cm-table textarea){
    display:block;width:100%;min-width:0;margin:0;padding:0;border:0;resize:none;overflow:hidden;
    background:transparent;color:inherit;font:inherit;line-height:inherit;outline:none;
  }
  .live :global(.cm-table :is(td,th):focus-within){box-shadow:inset 0 0 0 1px var(--accent)}
  .live :global(.cm-block) {
    margin: 4px 0;
    max-width: 100%;
  }
  .live :global(.cm-editor:has(.cm-content:active) .cm-tooltip.format-tip){visibility:hidden}
  .live :global(.cm-tooltip.format-tip){
    background:var(--bg-raised);border:1px solid var(--line-strong);border-radius:var(--radius);
    box-shadow:var(--shadow);z-index:6;max-width:100%;overflow-x:auto
  }
  .live :global(.cm-tooltip-autocomplete) {
    background: var(--bg-raised);
    border: 1px solid var(--line-strong);
    font-family: var(--font-ui);
  }
  .live :global(.cm-tooltip.cm-tooltip-autocomplete > ul) {
    font-family: var(--font-ui);
    font-size: 13.5px;
  }
  .live :global(.cm-tooltip-autocomplete ul li) {
    padding: 8px 12px !important;
  }
  .live :global(.cm-tooltip-autocomplete ul li[aria-selected]) {
    background: color-mix(in srgb, var(--accent) 22%, transparent);
    color: var(--ink);
  }
  .live :global(.cm-completionDetail) {
    color: var(--ink-3);
    font-style: normal;
    margin-left: 10px;
  }
  .live :global(.cm-h){position:relative;padding-right:48px}
  .live :global(.section-tools){position:absolute;right:0;display:inline-flex;gap:1px;align-items:center;font:16px/1 var(--font-ui);color:var(--ink-2)}
  .live :global(.section-tools button){display:grid;place-items:center;width:22px;height:24px;border-radius:3px;opacity:.55}
  .live :global(.section-tools .grip){touch-action:none;cursor:grab;opacity:0}
  .live :global(.cm-h:hover .section-tools button),.live :global(.section-tools:focus-within button){opacity:1}
  .live :global(.section-tools button:disabled){visibility:hidden}
  .live :global(.section-tools button:first-child::before){content:"";width:7px;height:7px;border:solid currentColor;border-width:0 1.5px 1.5px 0;transform:rotate(45deg) translate(-1px,-1px)}
  .live :global(.section-tools button[aria-expanded=false]::before){transform:rotate(-45deg)}
  .live :global(.section-tools button:hover){background:var(--bg-raised);color:var(--accent)}
  .live :global(.cm-h.drop-before){box-shadow:inset 0 2px var(--accent)}
  .live :global(.cm-h.drop-after){box-shadow:inset 0 -2px var(--accent)}
  .live :global(.cm-foldPlaceholder){background:var(--bg-raised);border:1px solid var(--line-strong);color:var(--accent);font:14px var(--font-ui);margin-left:10px;padding:0 6px}
  .live :global(.cm-tooltip-autocomplete){box-shadow:var(--shadow);border-radius:var(--radius);overflow:hidden;max-width:min(470px,80vw)}
  .live :global(.cm-completionLabel){font-weight:600}
</style>
