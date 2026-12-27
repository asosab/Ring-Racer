const links=[...document.querySelectorAll('.gallery-grid figure a')];
const viewer=document.querySelector('#gallery-viewer');
const image=document.querySelector('#gallery-image');
const caption=document.querySelector('#gallery-caption');
let current=0;

function show(index) {
  current=(index+links.length)%links.length;
  const link=links[current],figure=link.closest('figure');
  image.src=link.href;
  image.alt=link.querySelector('img').alt;
  caption.textContent=figure.querySelector('strong').textContent+' · '+figure.querySelector('span').textContent+' · '+(current+1)+' / '+links.length;
}

if(viewer && typeof viewer.showModal==='function') {
  links.forEach((link,index)=>link.addEventListener('click',event=>{
    if(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    show(index);
    viewer.showModal();
  }));
  viewer.querySelector('.gallery-close').addEventListener('click',()=>viewer.close());
  document.querySelector('#gallery-prev').addEventListener('click',()=>show(current-1));
  document.querySelector('#gallery-next').addEventListener('click',()=>show(current+1));
  viewer.addEventListener('keydown',event=>{
    if(event.key==='ArrowLeft' || event.key==='ArrowRight') {
      event.preventDefault();
      show(current+(event.key==='ArrowRight'?1:-1));
    }
  });
  viewer.addEventListener('click',event=>{if(event.target===viewer) viewer.close();});
}
