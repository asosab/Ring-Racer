import {gameApiUrl} from './game-api.js?v=shared-2';
import {appearance} from './appearance.js';

export function createPlayerProfile() {
  const key='ring-racer-profile';
  let stored={},id='';
  try {stored=JSON.parse(localStorage.getItem(key)||'{}');id=localStorage.getItem(key+'-id')||'';} catch {}
  if(!id) id=globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+Math.random().toString(36).slice(2);
  let value={name:stored.name||'Jinete '+Math.floor(1000+Math.random()*9000),appearance:appearance(stored.appearance)};
  let changed=false, timer;
  function remember() {
    try {localStorage.setItem(key,JSON.stringify(value));localStorage.setItem(key+'-id',id);} catch {}
  }
  async function publish() {
    try {await fetch(gameApiUrl('profile'),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,...value})});} catch {}
  }
  remember();
  const ready=(async()=>{
    try {
      const response=await fetch(gameApiUrl('profile?id='+encodeURIComponent(id)));
      if(!response.ok || !response.headers.get('content-type')?.includes('json'))return;
      const remote=(await response.json()).profile;
      if(remote && !stored.name && !changed) {value={name:remote.name,appearance:appearance(remote.appearance)};remember();}
      else if(!remote) await publish();
    } catch {}
  })();
  return {
    ready,
    get value(){return value;},
    update(next) {
      changed=true;
      value={name:String(next.name??value.name).trim().slice(0,24)||'Jinete',
        appearance:appearance(next.appearance??value.appearance)};
      remember();clearTimeout(timer);timer=setTimeout(publish,350);
    }
  };
}
