import {sharedGameUrl} from './game-api.js?v=shared-2';
import {createSocialRoom} from './social-client.js?v=shared-2';

export function createSocialUI({profile,isRacing,getAppearance,getRacePlayer,onVisitors}) {
  const $=id=>document.getElementById(id);
  const visitor={x:-6,z:-3.9,area:'street'};
  const keys=new Set();
  const nameField=$('social-name'), riderName=$('rider-name');
  let name=profile?.value.name || 'Visitante';
  nameField.value=name; riderName.value=name;
  function rename(value) {
    name=value.trim().slice(0,24) || 'Visitante';
    profile?.update({name});
    try {sessionStorage.setItem('ring-visitor-name',name);} catch {}
  }
  nameField.addEventListener('input',()=>{rename(nameField.value);if(!riderName.disabled) riderName.value=name;});
  riderName.addEventListener('input',()=>{rename(riderName.value);nameField.value=name;});
  let lastMessages='', placed=false;
  function update(data,id) {
    if(!placed) {
      const me=data.visitors.find(p=>p.id===id);
      if(me) {visitor.x=me.x;visitor.z=me.z;placed=true;}
    }
    onVisitors(data.visitors,id);
    const signature=data.messages.map(m=>m.id).join(',');
    if(signature===lastMessages) return;
    lastMessages=signature;
    const list=$('chat-messages'), atEnd=list.scrollHeight-list.scrollTop-list.clientHeight<35;
    list.replaceChildren();
    for(const message of data.messages) {
      const row=document.createElement('p'), author=document.createElement('strong'), time=document.createElement('time');
      author.textContent=message.name; time.textContent=new Date(message.created*1000).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'});
      row.append(author,document.createTextNode(' · '),time,document.createTextNode('  '+message.text)); list.append(row);
    }
    if(atEnd || list.children.length===data.messages.length && data.messages.length<3) list.scrollTop=list.scrollHeight;
  }
  const room=createSocialRoom(()=>({...visitor,spawn:!placed,name,appearance:getAppearance(),riding:isRacing(),race_player:getRacePlayer()}),update,status=>{
    $('social-status').textContent=status==='online'?'● Conectado en directo':'Sin servidor compartido';
    $('chat-send').disabled=status!=='online';
    if(status!=='online') {
      const feedback=$('chat-feedback');
      feedback.textContent='No se pudo conectar al juego compartido.';
      if(location.hostname==='asosab.github.io') {
        const link=document.createElement('a');
        link.href=sharedGameUrl;
        link.textContent=' Abrir el juego en el servidor';
        feedback.append(link);
      }
    }
    else $('chat-feedback').textContent='Usá las flechas o WASD para pasear. Elegí calle o Altillo para cambiar de lugar.';
  });
  $('chat-form').addEventListener('submit',async e=>{
    e.preventDefault(); const input=$('chat-text'), text=input.value.trim(); if(!text) return;
    try {await room.send(text); input.value='';} catch(error) {$('chat-feedback').textContent=error.message;}
  });
  const codes=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyS','KeyA','KeyD'];
  document.addEventListener('keydown',e=>{
    if(isRacing() || document.querySelector('dialog[open]') || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || !codes.includes(e.code)) return;
    e.preventDefault();keys.add(e.code);
  });
  document.addEventListener('keyup',e=>keys.delete(e.code));
  window.addEventListener('blur',()=>keys.clear());
  for(const button of document.querySelectorAll('[data-move]')) {
    const code={up:'KeyW',down:'KeyS',left:'KeyA',right:'KeyD'}[button.dataset.move];
    button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);keys.add(code);});
    for(const event of ['pointerup','pointercancel','lostpointercapture']) button.addEventListener(event,()=>keys.delete(code));
  }
  function setArea(area) {
    if(visitor.area===area) return;
    visitor.area=area;
    if(area==='balcony') {visitor.x=Math.max(-5,Math.min(5,visitor.x));visitor.z=-5.85;}
    else visitor.z=-3.9;
    room.refresh();
  }
  function updateMovement(dt) {
    if(isRacing()) {keys.clear();return;}
    const has=(...codes)=>codes.some(c=>keys.has(c));
    const dx=Number(has('ArrowRight','KeyD'))-Number(has('ArrowLeft','KeyA'));
    const dz=Number(has('ArrowDown','KeyS'))-Number(has('ArrowUp','KeyW'));
    const length=Math.hypot(dx,dz)||1, step=Math.min(dt,.05)*3/length;
    visitor.x=Math.max(visitor.area==='balcony'?-5:-30,Math.min(visitor.area==='balcony'?5:30,visitor.x+dx*step));
    if(visitor.area==='street') visitor.z=Math.max(-4.5,Math.min(4.5,visitor.z+dz*step));
  }
  return {visitor,updateMovement,setArea,get name(){return name;}};
}
