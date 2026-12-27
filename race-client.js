import {gameApiUrl} from './game-api.js?v=shared-2';
const RINGS = [16];
const clamp = (n,a,b) => Math.max(a,Math.min(b,n));
const START_Z = [-2.7,-1.35,0,1.35,2.7];

export function createRaceClient(onUpdate) {
  let remote = false, race = null, me = '', interval = 0, policy = null, last = 0;
  let received=0, oneWay=0, sequence=Date.now()*1000, pendingMove=null, sendingMove=false;
  function publish(r,latency=0) {
    received=performance.now();oneWay=latency;
    onUpdate(r,me,{oneWay});
  }
  async function sendMoves() {
    if(sendingMove) return;
    sendingMove=true;
    try {
      while(pendingMove) {
        const data=pendingMove;pendingMove=null;
        try {await post('action',data);} catch {}
      }
    } finally {sendingMove=false;}
  }
  const ready = Promise.all([
    fetch('./assets/bot-policy.json').then(r=>r.json()).then(p=>{policy=p;}),
    fetch(gameApiUrl('status')).then(r=>r.ok ? r.json() : null).then(s=>{remote=s?.mode==='shared';}).catch(()=>{})
  ]);
  const post = (path, data) => fetch(gameApiUrl(path), {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data)
  }).then(r=>{if(!r.ok) throw new Error('No se pudo conectar con la carrera'); return r.json();});
  const localPlayer = (name, bot=false, appearance={sex:'hombre',color:'verde'}) => ({id:String(Math.random()),name,bot,appearance,x:-26,score:0,hits:0,
    elapsed:0,finished:false,attempts:[],sprint:false,offsets:[],aims:[],hit_time:null,lane:0,slow_until:0,bump_at:-10,
    scare_until:0,scare_factor:1,z:0,steer:0,throttle:1});
  function strike(p, aim, index, aimSide=0) {
    if(race.winner) return;
    const candidates=RINGS.map((x,i)=>[Math.abs(x-p.x-2.2),i])
      .filter(([d,i])=>!p.attempts.includes(i) && (index===undefined || index===i)).sort((a,b)=>a[0]-b[0]);
    if(!candidates.length || candidates[0][0]>1.45) return;
    const [distance,i]=candidates[0]; p.attempts.push(i);
    const error=Math.abs(aim-2.42);
    if(error<=.25 && distance<=.65 && Math.abs(p.z+aimSide)<=.30){p.hits++;p.hit_time=p.elapsed;race.winner=p.id;}
  }
  const noise = () => Math.sqrt(-2*Math.log(Math.max(Math.random(),1e-8)))*Math.cos(2*Math.PI*Math.random());
  function tickLocal() {
    const now=performance.now(), dt=Math.min(.1,(now-last)/1000); last=now;
    if(race.phase==='waiting') {
      race.countdown=Math.max(0,(race.deadline-now)/1000);
      if(!race.countdown) {
        for(let i=0;i<4;i++) {
          const p=localPlayer(['Don Mateo','Doña Carmen','Don Julián','Doña Rosa'][i],true);
          p.appearance={sex:i%2?'mujer':'hombre',color:['azul','rojo','ocre','crema'][i]};
          p.offsets=RINGS.map(()=>policy.reaction_offset+noise()*policy.reaction_noise);
          p.aims=RINGS.map(()=>2.42+policy.aim_bias+noise()*policy.aim_noise);
          p.sprint=i===0; race.players.push(p);
        }
        race.phase='running';
        race.started=now; race.effect_time=0; race.effects=[];
        race.next_scare=now+1500+Math.random()*1300;
        race.players.forEach((p,i)=>{p.lane=i;p.z=START_Z[i];});
      }
    } else if(race.phase==='running') {
      race.effect_time=(now-race.started)/1000;
      if(now>=race.next_scare) {
        race.next_scare=now+1500+Math.random()*1300;
        const riders=race.players.filter(p=>!p.finished);
        if(riders.length) {
          const p=riders[Math.floor(Math.random()*riders.length)];
          const boost=Math.random()<.5;
          p.scare_until=now+900; p.scare_factor=boost?1.16:.72;
          race.effects.push({at:race.effect_time,source:Math.floor(Math.random()*4),lane:p.lane,boost});
        }
      }
      for(const p of race.players) {
        if(p.finished) continue;
        if(p.bot) p.steer=p.x>2 ? clamp(-p.z*1.2,-1,1) : 0;
        p.z=clamp(p.z+p.steer*2.5*dt,-3.2,3.2);
        const speed=(p.sprint?7.2:5.8)*(.65+.35*p.throttle)*(now<p.slow_until?.55:1)*(now<p.scare_until?p.scare_factor:1);
        const step=Math.min(dt,Math.max(0,(15-p.x)/speed));
        p.elapsed+=step; p.x+=step*speed;
        p.stumbling=now<p.slow_until;
        p.scared=now<p.scare_until;
        if(p.bot) RINGS.forEach((x,i)=>{if(!p.attempts.includes(i) && x-p.x-2.2<=p.offsets[i]) strike(p,p.aims[i],i);});
        RINGS.forEach((x,i)=>{if(p.x+2.2>x+1.45&&!p.attempts.includes(i))p.attempts.push(i);});
        if(p.x>=15-1e-8){p.x=15;p.finished=true;}
      }
      for(const p of race.players) {
        if(!p.finished && race.players.some(q=>q!==p&&!q.finished&&q.x>p.x&&q.x-p.x<1.25&&Math.abs(q.z-p.z)<.62))
          p.slow_until=Math.max(p.slow_until,now+250);
      }
      if(race.players.every(p=>p.finished)) race.phase='finished';
    }
    publish(race);
  }
  async function poll() {
    if(!race) return;
    if(remote) {
      const started=performance.now();
      const r=await fetch(gameApiUrl('race?id='+encodeURIComponent(race.id)));
      if(!r.ok) throw new Error('La carrera ya no está disponible');
      race=await r.json(); publish(race,Math.min(150,(performance.now()-started)/2));
    } else tickLocal();
  }
  function beginPolling() {
    last=performance.now();publish(race);
    let busy=false;
    interval=setInterval(async()=>{
      if(busy)return; busy=true;
      try {await poll(); if(race?.phase==='finished')clearInterval(interval);}
      catch(e){clearInterval(interval);onUpdate({phase:'error',error:e.message},me);}
      finally{busy=false;}
    },remote?100:30);
  }
  return {
    async join(name, appearance) {
      await ready; clearInterval(interval); pendingMove=null;
      if(remote) {const s=await post('join',{name,appearance}); race=s.race; me=s.player;}
      else {const p=localPlayer(name||'Jinete',false,appearance); me=p.id; race={id:'local',phase:'waiting',countdown:5,
        deadline:performance.now()+10000,players:[p]};}
      beginPolling();
    },
    async resume(id,player) {
      await ready;
      if(!remote)throw new Error('La carrera compartida no está disponible');
      clearInterval(interval);
      const response=await fetch(gameApiUrl('race?id='+encodeURIComponent(id)));
      if(!response.ok)throw new Error('La carrera ya no está disponible');
      const found=await response.json();
      if(found.mode!=='sortija' || !found.players.some(p=>p.id===player))throw new Error('No se encontró la anotación');
      race=found;me=player;beginPolling();
    },
    async action(aim,sprint,strikeNow=false,direction=0,controls={}) {
      if(!race || race.phase!=='running') return;
      const {steer=0,throttle=1,aimSide=0}=controls;
      if(remote) {
        const seen=(race.effect_time||0)+(performance.now()-received+oneWay)/1000;
        const data={race:race.id,player:me,aim,sprint,strike:strikeNow,bump:direction,steer,throttle,aimSide,seen,seq:++sequence};
        if(strikeNow || direction) {try {await post('action',data);} catch {}}
        else {pendingMove=data;void sendMoves();}
      }
      else {
        const p=race.players.find(p=>p.id===me);p.sprint=sprint;p.steer=clamp(steer,-1,1);p.throttle=clamp(throttle,0,1);
        if(strikeNow)strike(p,aim,undefined,aimSide);
        const now=performance.now();
        if(direction && now-p.bump_at>=1500) {
          p.bump_at=now;
          const q=race.players.find(q=>q.lane===p.lane+direction&&!q.finished&&Math.abs(q.x-p.x)<=1.6);
          if(q)q.slow_until=Math.max(q.slow_until,now+800);
        }
      }
    },
    async leave() {
      clearInterval(interval); pendingMove=null;
      if(remote && ['waiting','queued'].includes(race?.phase)) {try {await post('leave',{race:race.id,player:me});} catch {}}
      race=null;me='';
    },
    async current() {
      await ready;
      if(!remote) return null;
      try {const r=await fetch(gameApiUrl('current'));return (await r.json()).race;} catch {return null;}
    },
    get shared(){return remote;}
  };
}
