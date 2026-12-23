<script lang="ts">
  import {onMount,mount,unmount,type Snippet} from 'svelte';
  import {panes,detached} from '../panes.svelte';
  import {menu,closeMenu,pointMenu} from '../contextmenu.svelte';
  import {drawer} from '../tools/reference.svelte';
  import {app} from '../store.svelte';
  import {api} from '../api';
  import {fit,fitScreen} from '../screenFit.svelte';
  import PaneContent from './PaneContent.svelte';

  let {id,title=id,children,wide=false,width,height=820,onreturn,onpop,target}:{target?:HTMLElement;id:string;title?:string;children:Snippet;wide?:boolean;width?:number;height?:number;onpop?:()=>void;onreturn?:()=>void}=$props();
  let anchor:HTMLDivElement;
  let container=$state<HTMLDivElement>();
  // Reparent the live tool when it moves between a workspace tab and the sidebar.
  $effect(()=>{
    if(container&&!detached[id])(target??anchor).append(container);
  });
  onMount(()=>{
    // Keep event delegation rooted in the moving host, including in WebView2.
    const host=document.createElement('div');
    host.style.display='contents';
    container=host;
    anchor.append(host);
    const component=mount(PaneContent,{target:host,props:{children,id}});
    let child:Window|null=null;
    let observer:MutationObserver|undefined;
    let timer:number|undefined;
    // The window keeps the name it was opened with, even if the note is renamed.
    let opened='';
    function restore(closing=false){
      const win=child;
      child=null;
      const name=opened;
      clearInterval(timer);
      observer?.disconnect();
      if(menu.open?.pane===id)closeMenu();
      if(drawer.owner===id)drawer.close();
      anchor.append(host);
      if(!closing&&detached[id])onreturn?.();
      delete detached[id];
      if(win&&!win.closed){win.close();void api.closePane(name).catch(()=>{})}
    }
    // Sizes are for the app at 100%, and never more than the screen can show.
    const wide_=()=>Math.round(Math.min((width??(wide?1180:id==='notes'?380:490))*fit.size/100,screen.availWidth-20));
    const tall=()=>Math.round(Math.min(height*fit.size/100,screen.availHeight-50));
    /** Dropped low on the screen, the window moves up so all of it shows. Other displays are left alone. */
    function top({x,y}:{x:number;y:number}){
      const {availLeft:l=0,availTop:t=0,availWidth:w,availHeight:h}=screen as Screen&{availLeft?:number;availTop?:number};
      return x<l||x>=l+w||y<t||y>=t+h?y-14:Math.max(t,Math.min(y-14,t+h-tall()-40));
    }
    /** Open the window, with its title bar under `at` on the screen when it was dragged out. */
    function toggle(at?:{x:number;y:number}){
      if(child){restore();return}
      try{
        child=window.open('about:blank','_blank','popup,resizable=yes,width='+wide_()+',height='+tall()+(at?',left='+Math.round(at.x-90)+',top='+Math.round(top(at)):''));
        if(!child)throw Error();
        const win=child, doc=win.document;
        doc.title=opened=title+' · Gamemaster';
        const base=doc.createElement('base');
        base.href=document.baseURI;
        doc.head.append(base);
        for(const sheet of document.querySelectorAll('link[rel="stylesheet"],style'))doc.head.append(sheet.cloneNode(true));
        const theme=()=>{
          for(const from of [document.documentElement,document.body]){
            const to=from===document.body?doc.body:doc.documentElement;
            for(const attr of [...to.attributes])if(!from.hasAttribute(attr.name))to.removeAttribute(attr.name);
            for(const attr of from.attributes)to.setAttribute(attr.name,attr.value);
          }
          doc.body.dataset.pane=id;
          doc.body.style.cssText+=';display:flex;flex-direction:column;height:100dvh;margin:0;background:var(--bg-raised);overflow:hidden';
        };
        theme();
        observer=new MutationObserver(theme);
        for(const el of [document.documentElement,document.body])observer.observe(el,{attributes:true});
        doc.body.append(host);
        detached[id]=true;
        const returned=()=>{if(child===win)restore()};
        win.addEventListener('pagehide',returned,{once:true});
        win.addEventListener('keydown',e=>{
          if(e.key==='Escape'&&!e.defaultPrevented){
            if(menu.open)closeMenu();
            else if(drawer.owner===id)drawer.close();
          }
        });
        win.addEventListener('blur',closeMenu);
        win.addEventListener('contextmenu',e=>pointMenu(e,()=>[{label:'Put back in the main window',icon:'panel-left',run:()=>toggle()}]));
        timer=window.setInterval(()=>{if(win.closed)returned()},400);
        onpop?.();
        win.focus();
        void fitScreen().catch(()=>{});
      }catch{
        restore();
        app.notify('Could not open a second window. Check popup permissions.','error');
      }
    }
    panes.set(id,{toggle,active:()=>!!child&&!child.closed&&child.document.hasFocus(),reset:()=>restore(true),focus:()=>child?.focus()});
    return ()=>{
      panes.delete(id);
      restore(true);
      void unmount(component);
      host.remove();
    };
  });
</script>
<div bind:this={anchor} style="display:contents"></div>
