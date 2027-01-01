import {routeTarget} from './sessionLayout';
import {redo,undo} from '@codemirror/commands';
import {EditorView,WidgetType} from '@codemirror/view';
import type {Text} from '@codemirror/state';
import {tableCells} from './tableColumns';

interface CellEditor {
  doc:Text;
  html:string;
}
const editors=new WeakMap<HTMLTextAreaElement,CellEditor>();

function sourceRow(root:HTMLElement,view:EditorView,cell:HTMLTableCellElement){
  const row=(cell.parentElement as HTMLTableRowElement).rowIndex;
  const line=view.state.doc.lineAt(Number(root.dataset.start)).number+row+(row?1:0);
  if(line<=view.state.doc.lines)return view.state.doc.line(line);
}

function resize(input:HTMLTextAreaElement){
  input.style.height='auto';
  input.style.height=input.scrollHeight+'px';
}

function editCell(root:HTMLElement,view:EditorView,cell:HTMLTableCellElement){
  if(view.state.readOnly||cell.querySelector('textarea'))return;
  const line=sourceRow(root,view,cell);
  if(!line)return;
  const input=root.ownerDocument.createElement('textarea');
  const column=cell.cellIndex;
  input.rows=1;
  input.value=tableCells(line.text)[column]??'';
  input.setAttribute('aria-label','Edit table cell');
  const editing={doc:view.state.doc,html:cell.innerHTML};
  editors.set(input,editing);
  cell.replaceChildren(input);
  input.oninput=()=>{
    const current=sourceRow(root,view,cell);
    if(!current||view.state.readOnly)return;
    const values=tableCells(current.text);
    const width=cell.closest('table')!.rows[0].cells.length;
    while(values.length<width)values.push('');
    values[column]=input.value.replace(/\s*\n\s*/g,' ').replace(/(?<!\\)(?:\\\\)*\|/g,value=>value.slice(0,-1)+'\\|').trim();
    const transaction=view.state.update({
      changes:{from:current.from,to:current.to,insert:'| '+values.join(' | ')+' |'},userEvent:'input.type'
    });
    editing.doc=transaction.newDoc;
    view.dispatch(transaction);
    resize(input);
  };
  input.onblur=()=>{
    if(input.parentElement===cell)cell.innerHTML=editing.html;
  };
  input.onkeydown=event=>{
    if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='z'){
      event.preventDefault();
      if(event.shiftKey)redo(view);else undo(view);
    }else if(event.key==='Enter'||event.key==='Escape'){
      event.preventDefault();
      input.blur();
    }else if(event.key==='Tab'){
      const cells=Array.from(root.querySelectorAll<HTMLTableCellElement>('td,th'));
      const next=cells[cells.indexOf(cell)+(event.shiftKey?-1:1)];
      if(next){event.preventDefault();next.focus()}
    }
  };
  input.focus();
  input.setSelectionRange(input.value.length,input.value.length);
  resize(input);
}

export type RouteNavigation={titles:string[];go:(index:number)=>void};

export class TableWidget extends WidgetType {
  constructor(readonly html:string,readonly start:number,readonly locked:boolean,readonly routes?:RouteNavigation){super()}
  eq(other:TableWidget){
    return this.html===other.html&&this.start===other.start&&this.locked===other.locked&&this.routes===other.routes;
  }
  updateDOM(root:HTMLElement,view:EditorView){
    if(this.locked||!!this.routes!==root.hasAttribute('data-session'))return false;
    const temp=root.ownerDocument.createElement('div');
    temp.innerHTML=this.html;
    this.addRoutes(temp);
    root.classList.toggle('scene-routes',temp.classList.contains('scene-routes'));
    const from=Array.from(root.querySelectorAll<HTMLTableCellElement>('td,th'));
    const to=Array.from(temp.querySelectorAll<HTMLTableCellElement>('td,th'));
    if(from.length!==to.length||from.some((cell,i)=>cell.tagName!==to[i].tagName||cell.cellIndex!==to[i].cellIndex))return false;
    root.dataset.start=String(this.start);
    from.forEach((cell,i)=>{
      cell.tabIndex=this.locked?-1:0;
      cell.style.cssText=to[i].style.cssText;
      const input=cell.querySelector('textarea');
      const editing=input&&editors.get(input);
      if(!input||!editing||this.locked){
        if(cell.innerHTML!==to[i].innerHTML)cell.innerHTML=to[i].innerHTML;
        return;
      }
      if(editing.doc!==view.state.doc){
        const row=sourceRow(root,view,cell);
        input.value=row?tableCells(row.text)[cell.cellIndex]??'':'';
        editing.doc=view.state.doc;
      }
      editing.html=to[i].innerHTML;
      resize(input);
    });
    return true;
  }
  toDOM(view:EditorView){
    const root=view.dom.ownerDocument.createElement('div');
    root.className='cm-block prose cm-table';
    root.dataset.start=String(this.start);
    root.innerHTML=this.html;
    if(this.routes){
      root.dataset.session='';
      this.addRoutes(root);
      root.addEventListener('click',event=>{
        const link=(event.target as Element).closest<HTMLButtonElement>('button[data-route]');
        if(link)this.routes?.go(Number(link.dataset.route));
      });
    }
    for(const cell of root.querySelectorAll('td,th'))(cell as HTMLElement).tabIndex=this.locked?-1:0;
    root.addEventListener('focusin',event=>{
      const target=event.target as HTMLElement;
      if(target.matches('td,th'))editCell(root,view,target as HTMLTableCellElement);
    });
    return root;
  }
  // Decorate the destination cell itself. Focusing the cell still edits
  // its Markdown, and the button remains usable when the note is locked.
  addRoutes(root:HTMLElement){
    const table=root.querySelector('table'),nav=this.routes;
    if(!nav||!table||table.rows.length<2||!/^Route\s+/i.test(table.rows[0].cells[0]?.textContent?.trim()??''))return;
    const rows=Array.from(table.rows).slice(1);
    root.classList.add('scene-routes');
    for(const cell of rows.at(-1)!.cells){
      const lines=rows.map(r=>r.cells[cell.cellIndex]?.textContent?.trim()??'');
      const index=routeTarget(lines,nav.titles);
      if(index<0)continue;
      const button=root.ownerDocument.createElement('button');
      button.type='button';
      button.dataset.route=String(index);
      button.textContent=nav.titles[index]+' →';
      const last=lines.at(-1)!;
      if(/^next\s*:/i.test(last)&&last.replace(/^next\s*:\s*/i,'').trim().toLowerCase()===nav.titles[index].toLowerCase()&&!cell.querySelector('a,input,img')){
        cell.replaceChildren(button);
      }else cell.append(button);
    }
  }
  ignoreEvent(event:Event){return event.type!=='contextmenu'}
}
