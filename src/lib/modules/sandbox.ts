// Community modules are other people's code. Each one runs in its own worker, inside a hidden
// frame with an opaque origin and no network. It can't touch the page, the files, Tauri or the
// internet: it can only post messages, which community.svelte.ts answers.
import boot from './worker.js?raw';

const FRAME=`<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' blob:; worker-src blob:; connect-src 'none'"><script>
let worker;
addEventListener('message',e=>{
  if(e.source!==parent)return;
  if(worker)return worker.postMessage(e.data);
  worker=new Worker(URL.createObjectURL(new Blob([e.data],{type:'text/javascript'})));
  worker.onmessage=m=>parent.postMessage(m.data,'*');
  worker.onerror=x=>{x.preventDefault();parent.postMessage({t:'crash',text:x.message||'The code could not be read.'},'*')};
});
parent.postMessage({t:'frame'},'*');
</script>`;

/** Messages a module may send each second before it is stopped. */
const FLOOD=400;

export interface Sandbox {post(message:unknown):void;stop():void}

export function startSandbox(code:string,settings:Record<string,unknown>,receive:(message:Record<string,unknown>)=>void,failed:(reason:string)=>void):Sandbox{
  const frame=document.createElement('iframe');
  frame.setAttribute('sandbox','allow-scripts');
  frame.hidden=true;
  frame.srcdoc=FRAME;
  let started=false,stopped=false,missed=0,count=0;
  const post=(message:unknown)=>{if(!stopped)frame.contentWindow?.postMessage(message,'*')};
  function stop(){
    if(stopped)return;
    stopped=true;
    clearInterval(pulse);clearInterval(meter);
    removeEventListener('message',listen);
    frame.remove();
  }
  function fail(reason:string){if(!stopped){stop();failed(reason)}}
  function listen(e:MessageEvent){
    if(stopped||e.source!==frame.contentWindow||!e.data||typeof e.data!=='object')return;
    if(++count>FLOOD)return fail('It sent too many messages, so Gamemaster stopped it.');
    const message=e.data as Record<string,unknown>;
    if(message.t==='frame'){
      if(started)return;
      started=true;
      post(`const __init=${JSON.stringify({settings})};\n${boot}\n(async()=>{\n${code}\n})().then(()=>postMessage({t:'ready'}),e=>postMessage({t:'crash',text:String(e?.message??e)}));`);
    }
    else if(message.t==='pong')missed=0;
    else if(message.t==='crash')fail(String(message.text).slice(0,400));
    else receive(message);
  }
  // A worker stuck in a loop never freezes the app, but it does need stopping.
  const pulse=setInterval(()=>{
    if(started&&missed++>=3)return fail('It stopped responding.');
    if(started)post({t:'ping'});
  },3000);
  const meter=setInterval(()=>{count=0},1000);
  addEventListener('message',listen);
  document.body.append(frame);
  return {post,stop};
}
