const RINGS = [-12, 2, 16];
const clamp = (n,a,b) => Math.max(a,Math.min(b,n));

export function createRaceClient(onUpdate) {
  let remote = false, race = null, me = '', interval = 0, policy = null, last = 0;
  const ready = Promise.all([
    fetch('./assets/bot-policy.json').then(r=>r.json()).then(p=>{policy=p;}),
    fetch('./api/status').then(r=>r.ok ? r.json() : null).then(s=>{remote=s?.mode==='shared';}).catch(()=>{})
  ]);
  const post = (path, data) => fetch('./api/'+path, {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data)
  }).then(r=>{if(!r.ok) throw new Error('No se pudo conectar con la carrera'); return r.json();});
  const localPlayer = (name, bot=false) => ({id:String(Math.random()),name,bot,x:-26,score:0,hits:0,
    elapsed:0,finished:false,attempts:[],sprint:false,offsets:[],aims:[]});
  function strike(p, aim, index) {
    const candidates=RINGS.map((x,i)=>[Math.abs(x-p.x-2.2),i])
      .filter(([d,i])=>!p.attempts.includes(i) && (index===undefined || index===i)).sort((a,b)=>a[0]-b[0]);
    if(!candidates.length || candidates[0][0]>1.45) return;
    const [distance,i]=candidates[0]; p.attempts.push(i);
    const error=Math.abs(aim-2.42);
    if(error<=.25){p.hits++;p.score+=error<=.10 && distance<=.65 ? 125 : 100;}
  }
  const noise = () => Math.sqrt(-2*Math.log(Math.max(Math.random(),1e-8)))*Math.cos(2*Math.PI*Math.random());
  function tickLocal() {
    const now=performance.now(), dt=Math.min(.1,(now-last)/1000); last=now;
    if(race.phase==='waiting') {
      race.countdown=Math.max(0,(race.deadline-now)/1000);
      if(!race.countdown) {
        for(let i=0;i<4;i++) {
          const p=localPlayer(['Don Mateo','Doña Carmen','Don Julián','Doña Rosa'][i],true);
          p.offsets=RINGS.map(()=>policy.reaction_offset+noise()*policy.reaction_noise);
          p.aims=RINGS.map(()=>2.42+policy.aim_bias+noise()*policy.aim_noise);
          p.sprint=i===0; race.players.push(p);
        }
        race.phase='running';
      }
    } else if(race.phase==='running') {
      for(const p of race.players) {
        if(p.finished) continue;
        p.elapsed+=dt; p.x+=dt*(p.sprint?7.2:5.8);
        if(p.bot) RINGS.forEach((x,i)=>{if(!p.attempts.includes(i) && x-p.x-2.2<=p.offsets[i]) strike(p,p.aims[i],i);});
        RINGS.forEach((x,i)=>{if(p.x+2.2>x+1.45&&!p.attempts.includes(i))p.attempts.push(i);});
        if(p.x>=26){p.x=26;p.finished=true;}
      }
      if(race.players.every(p=>p.finished)) race.phase='finished';
    }
    onUpdate(race,me);
  }
  async function poll() {
    if(!race) return;
    if(remote) {
      const r=await fetch('./api/race?id='+encodeURIComponent(race.id));
      if(!r.ok) throw new Error('La carrera ya no está disponible');
      race=await r.json(); onUpdate(race,me);
    } else tickLocal();
  }
  return {
    async join(name) {
      await ready; clearInterval(interval);
      if(remote) {const s=await post('join',{name}); race=s.race; me=s.player;}
      else {const p=localPlayer(name||'Jinete'); me=p.id; race={id:'local',phase:'waiting',countdown:5,
        deadline:performance.now()+10000,players:[p]};}
      last=performance.now(); onUpdate(race,me);
      let busy=false;
      interval=setInterval(async()=>{
        if(busy)return; busy=true;
        try {await poll(); if(race?.phase==='finished')clearInterval(interval);}
        catch(e){clearInterval(interval);onUpdate({phase:'error',error:e.message},me);}
        finally{busy=false;}
      },remote?150:30);
    },
    async action(aim,sprint,strikeNow=false) {
      if(!race || race.phase!=='running') return;
      if(remote) {try {await post('action',{race:race.id,player:me,aim,sprint,strike:strikeNow});} catch {}}
      else {const p=race.players.find(p=>p.id===me);p.sprint=sprint;if(strikeNow)strike(p,aim);}
    },
    async leave() {
      clearInterval(interval);
      if(remote && ['waiting','queued'].includes(race?.phase)) {try {await post('leave',{race:race.id,player:me});} catch {}}
      race=null;me='';
    },
    async current() {
      await ready;
      if(!remote) return null;
      try {const r=await fetch('./api/current');return (await r.json()).race;} catch {return null;}
    },
    get shared(){return remote;}
  };
}
