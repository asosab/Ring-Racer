import {gameApiUrl} from './game-api.js?v=shared-2';
export function createRelayClient(onUpdate,onConnection) {
  let race=null,player='',watch=null,busy=false,stopped=false,lastAction=0,lastKey='',version=0;
  const post=async(path,data)=>{
    const r=await fetch(gameApiUrl(path),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
    if(!r.ok)throw new Error('No se pudo conectar con la carrera');
    return r.json();
  };
  async function poll() {
    if(busy||stopped)return;
    busy=true;
    const stamp=version;
    try {
      let nextRace=race,nextWatch=null;
      if(nextRace) {
        const r=await fetch(gameApiUrl('race?id='+encodeURIComponent(nextRace.id)));
        if(!r.ok)throw new Error('La carrera ya no está disponible');
        nextRace=await r.json();
      }
      if(!nextRace || ['waiting','queued'].includes(nextRace.phase)) {
        const r=await fetch(gameApiUrl('current'));
        if(!r.ok || !r.headers.get('content-type')?.includes('json'))throw new Error('Sin servidor compartido');
        nextWatch=(await r.json()).race;
      }
      if(stamp!==version)return;
      race=nextRace;watch=nextWatch;
      onConnection(true);onUpdate(race,player,watch);
    } catch(e) {if(stamp===version)onConnection(false,e.message);}
    finally {busy=false;}
  }
  const timer=setInterval(poll,250);
  poll();
  return {
    async join(profile,mode='postas') {
      const stamp=++version;
      const r=await post('join',{mode,name:profile.name,appearance:profile.appearance});
      if(stamp!==version)return;
      race=r.race;player=r.player;onUpdate(race,player,watch);
    },
    async leave() {
      ++version;
      if(race && ['waiting','queued'].includes(race.phase)) {
        await post('leave',{race:race.id,player});
      }
      ++version;
      race=null;player='';watch=null;lastKey='';onUpdate(null,'',null);
    },
    control(input,now) {
      if(!race || race.phase!=='running')return;
      const key=[input.steer,input.throttle,input.sprint].join(',');
      if(now-lastAction<100 || (key===lastKey && now-lastAction<500))return;
      lastAction=now;lastKey=key;
      post('action',{race:race.id,player,...input}).catch(()=>{});
    },
    dispose(){stopped=true;clearInterval(timer);},
    get race(){return race;},get player(){return player;}
  };
}
