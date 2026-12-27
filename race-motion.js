// Render snapshots on the animation clock, independently of network updates.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const blend=(a,b,t)=>a+(b-a)*t;
export const RACE_RENDER_DELAY=120;
export class RaceMotion {
  constructor() {this.frames=[];this.own=null;this.id='';}
  reset() {this.frames=[];this.own=null;this.id='';}
  push(race,at,oneWay=0) {
    if(!race || race.phase!=='running') return;
    if(this.id!==race.id) {this.reset();this.id=race.id;}
    const time=at-clamp(oneWay,0,150);
    const players=new Map(race.players.map(p=>[p.id,{x:p.x,z:p.z??0,finished:p.finished}]));
    const previous=this.frames.at(-1);
    if(previous && time<=previous.time) return;
    const frame={time,players};
    this.frames.push(frame);
    while(this.frames.length>12 || (this.frames.length>2 && time-this.frames[0].time>1200)) this.frames.shift();
  }
  sample(id,now) {
    const frames=this.frames;
    if(!frames.length) return null;
    const target=now-RACE_RENDER_DELAY;
    let a=frames[0],b=frames.at(-1);
    if(target<=a.time) return a.players.get(id)||null;
    for(let i=1;i<frames.length;i++) {
      if(frames[i].time>=target) {a=frames[i-1];b=frames[i];break;}
    }
    const p=a.players.get(id),q=b.players.get(id);
    if(!p || !q) return q||p||null;
    if(target<=b.time && b.time>a.time) {
      const t=clamp((target-a.time)/(b.time-a.time),0,1);
      return {x:blend(p.x,q.x,t),z:blend(p.z,q.z,t)};
    }
    if(frames.length<2 || q.finished) return q;
    a=frames.at(-2);
    const prev=a.players.get(id);
    if(!prev) return q;
    const seconds=Math.max(.02,(b.time-a.time)/1000);
    const extra=clamp((target-b.time)/1000,0,.18);
    return {x:Math.min(15,q.x+clamp((q.x-prev.x)/seconds,0,9)*extra),
      z:clamp(q.z+clamp((q.z-prev.z)/seconds,-2.5,2.5)*extra,-3.2,3.2)};
  }
  ownPosition(id,now,dt,input,flags={}) {
    const frame=this.frames.at(-1),p=frame?.players.get(id);
    if(!p) return null;
    const seconds=clamp(dt,0,.05),age=clamp((now-frame.time)/1000,0,.35);
    const speed=(input.sprint?7.2:5.8)*(.65+.35*input.throttle)
      *(flags.stumbling?.55:1)*(flags.scared?.94:1);
    const tx=Math.min(15,p.x+speed*age);
    const tz=clamp(p.z+input.steer*2.5*age,-3.2,3.2);
    if(!this.own || Math.abs(this.own.x-tx)>2) this.own={x:tx,z:tz};
    else {
      const correction=1-Math.exp(-8*seconds);
      this.own.x=clamp(this.own.x+speed*seconds+(tx-this.own.x)*correction, -26,15);
      this.own.z=clamp(this.own.z+input.steer*2.5*seconds+(tz-this.own.z)*correction,-3.2,3.2);
    }
    return this.own;
  }
}
