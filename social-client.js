import {gameApiUrl} from './game-api.js?v=shared-2';
export function createSocialRoom(readPresence,onUpdate,onStatus) {
  let id;
  try {id=sessionStorage.getItem('ring-social-visitor');} catch {}
  if(!id) {
    id=globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2)+Date.now();
    try {sessionStorage.setItem('ring-social-visitor',id);} catch {}
  }
  let shared=false, busy=false, timer;
  const post=async (path,data)=>{
    const response=await fetch(gameApiUrl(path),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
    if(!response.ok) throw new Error('No se pudo conectar con la sala');
    return response.json();
  };
  async function refresh() {
    if(!shared || busy) return;
    busy=true;
    try {onUpdate(await post('presence',{...readPresence(),id}),id);onStatus('online');}
    catch {onUpdate({visitors:[],messages:[]},id);onStatus('offline');}
    finally {busy=false;}
  }
  async function start() {
    try {
      const response=await fetch(gameApiUrl('status'));
      const status=response.ok ? await response.json() : null;
      shared=status?.mode==='shared' && status.chat_revision==='spatial-1';
    } catch {shared=false;}
    if(!shared) {onStatus('offline');return;}
    await refresh(); timer=setInterval(refresh,900);
  }
  function close() {
    clearInterval(timer);
    if(shared) navigator.sendBeacon(gameApiUrl('social-leave'),new Blob([JSON.stringify({id})],{type:'application/json'}));
  }
  window.addEventListener('pagehide',close);
  window.addEventListener('pageshow',event=>{if(event.persisted && shared){refresh();timer=setInterval(refresh,900);}});
  start();
  return {id,refresh,async send(text) {
    if(!shared) throw new Error('El chat necesita el servidor compartido');
    await post('presence',{...readPresence(),id});
    onUpdate(await post('chat',{id,text}),id); onStatus('online');
  }};
}
