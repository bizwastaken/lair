// @ts-nocheck: plain source text, loaded by sandbox.ts and never imported as code.
// Runs inside a community module's worker, before the module's own code.
// `__init` is prepended by sandbox.ts. Everything a module can reach is defined here;
// the app checks permissions again on its side (community.svelte.ts).
const gamemaster=(()=>{
  const send=self.postMessage.bind(self);
  const waiting=new Map(),listeners=new Map(),commands=new Map(),values={};
  let calls=0,render=null,settings=Object.freeze({...__init.settings}),generation=0,actions=new Map(),previous=new Map(),queued=false;
  const report=error=>send({t:'error',text:String(error?.message??error)});
  const attempt=async(fn,...args)=>{try{return await fn(...args)}catch(error){report(error)}};
  const call=(method,...args)=>new Promise((resolve,reject)=>{
    const id=++calls;
    waiting.set(id,{resolve,reject});
    send({t:'call',id,method,args});
  });
  function plain(blocks){
    return (Array.isArray(blocks)?blocks:[blocks]).filter(Boolean).map(block=>{
      const {run,change,...rest}=block;
      if(typeof run==='function'){
        rest.action=generation+'.'+actions.size;
        actions.set(rest.action,run);
      }
      if(rest.key!==undefined){
        if(!Object.hasOwn(values,rest.key))values[rest.key]=rest.value??(rest.type==='toggle'?false:rest.type==='select'?rest.options?.[0]??'':'');
        rest.value=values[rest.key];
        if(typeof change==='function')actions.set('change:'+rest.key,change);
      }
      if(rest.type==='row')rest.blocks=plain(rest.blocks);
      return rest;
    });
  }
  async function draw(){
    queued=false;
    if(!render)return;
    previous=actions;actions=new Map();generation++;
    const blocks=await attempt(render,values);
    if(blocks)send({t:'blocks',blocks:JSON.parse(JSON.stringify(plain(blocks)))});
  }
  function refresh(){if(!queued){queued=true;queueMicrotask(draw)}}
  self.onmessage=({data:m})=>{
    if(m.t==='ping')send({t:'pong'});
    else if(m.t==='reply'){
      const w=waiting.get(m.id);
      waiting.delete(m.id);
      if(m.error)w?.reject(Error(m.error));else w?.resolve(m.value);
    }
    else if(m.t==='render')refresh();
    else if(m.t==='action'){
      const run=actions.get(m.id)??previous.get(m.id);
      if(run)attempt(run,values).then(refresh);
    }
    else if(m.t==='change'){
      values[m.key]=m.value;
      const change=actions.get('change:'+m.key);
      if(change)attempt(change,m.value).then(refresh);else refresh();
    }
    else if(m.t==='command'){const c=commands.get(m.id);if(c)attempt(c).then(refresh)}
    else if(m.t==='settings'){settings=Object.freeze({...m.settings});refresh()}
    else if(m.t==='event')for(const fn of listeners.get(m.name)??[])attempt(fn,m.data);
  };
  self.addEventListener('unhandledrejection',e=>{e.preventDefault();report(e.reason)});
  return Object.freeze({
    api:1,
    get settings(){return settings},
    panel(fn){render=fn;send({t:'panel'});refresh()},
    refresh,
    command({id,name,icon},run){commands.set(String(id),run);send({t:'command',id:String(id),name:String(name),icon:icon&&String(icon)})},
    on(name,fn){
      if(!listeners.has(name))listeners.set(name,new Set());
      listeners.get(name).add(fn);
      return ()=>listeners.get(name).delete(fn);
    },
    notes:Object.freeze({
      list:()=>call('notes.list'),get:id=>call('notes.get',id),search:text=>call('notes.search',text),
      current:()=>call('notes.current'),open:id=>call('notes.open',id),
      create:note=>call('notes.create',note),append:(id,text)=>call('notes.append',id,text)
    }),
    initiative:Object.freeze({get:()=>call('initiative.get')}),
    calendar:Object.freeze({today:()=>call('calendar.today')}),
    storage:Object.freeze({get:()=>call('storage.get'),set:value=>call('storage.set',value)}),
    roll:text=>call('roll',text),
    notify:text=>call('notify',text)
  });
})();
