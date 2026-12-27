import * as T from 'three';

// All coordinates are metres east and south of the supplied Altillo location.
const ORIGIN = [-17.783113432394256, -63.180403122295616];
const METRES_PER_DEGREE = Math.PI / 180 * 6371000;
const EAST_SCALE = METRES_PER_DEGREE * Math.cos(ORIGIN[0] * Math.PI / 180);
const WIDTHS = {
  motorway: 23, trunk: 20, primary: 16, secondary: 13, tertiary: 10,
  residential: 7, unclassified: 7, living_street: 5, service: 4
};

export function nearestRoadPoint(features) {
  let best = null;
  for (const feature of features) {
    if (feature.name.trim().toLowerCase() !== 'calle beni') continue;
    for (let i = 1; i < feature.points.length; i++) {
      const [a,b] = [feature.points[i-1],feature.points[i]];
      const dx=b[0]-a[0], dz=b[1]-a[1], len=dx*dx+dz*dz;
      if (!len) continue;
      const t=Math.max(0,Math.min(1,-(a[0]*dx+a[1]*dz)/len));
      const x=a[0]+t*dx, z=a[1]+t*dz, distance=x*x+z*z;
      if (!best || distance<best.distance) best={x,z,distance};
    }
  }
  return best;
}

export function createCityIntro({
  loadTexture=()=>new T.TextureLoader().loadAsync('./assets/santa-cruz-sentinel.jpg')
}={}) {
  const scene = new T.Scene();
  scene.background = new T.Color(0xd9dfc8);
  const camera = new T.OrthographicCamera(-1,1,1,-1,.1,100000);
  const ground = new T.Mesh(new T.PlaneGeometry(90000,90000),
    new T.MeshBasicMaterial({color:0xd9dfc8}));
  ground.rotation.x=-Math.PI/2;
  ground.position.y=-1;
  scene.add(ground);
  let landing={x:0,z:0}, ready=false, failed=false;

  // Combine each layer into one mesh to keep the city view responsive.
  const layers = new Map(), roads = [], mapMeshes = [];
  let satellite;
  function layer(key,color,y) {
    if (!layers.has(key)) layers.set(key,{color,y,vertices:[],indices:[]});
    return layers.get(key);
  }
  function polygon(points,key,color,y) {
    if(points.length<4) return;
    const first=points[0], last=points[points.length-1];
    if(Math.hypot(first[0]-last[0],first[1]-last[1])>.2) return;
    const ring=points.slice(0,-1);
    const faces=T.ShapeUtils.triangulateShape(ring.map(p=>new T.Vector2(...p)),[]);
    if(!faces.length) return;
    const batch=layer(key,color,y), start=batch.vertices.length/3;
    for(const [x,z] of ring) batch.vertices.push(x,y,z);
    for(const face of faces) batch.indices.push(...face.map(i=>start+i));
  }
  function road(points,key,color,y,width,expandedWidth) {
    if(points.length<2) return;
    const batch=layer(key,color,y), start=batch.vertices.length/3;
    if(!batch.expanded) batch.expanded=[];
    for(let i=0;i<points.length;i++) {
      const prev=points[Math.max(0,i-1)], next=points[Math.min(points.length-1,i+1)];
      const dx=next[0]-prev[0], dz=next[1]-prev[1], length=Math.hypot(dx,dz)||1;
      const nx=-dz/length*width/2, nz=dx/length*width/2;
      batch.vertices.push(points[i][0]+nx,y,points[i][1]+nz,
                          points[i][0]-nx,y,points[i][1]-nz);
      const factor=expandedWidth/width;
      batch.expanded.push(points[i][0]+nx*factor,y,points[i][1]+nz*factor,
                          points[i][0]-nx*factor,y,points[i][1]-nz*factor);
      if(i) {
        const a=start+i*2;
        batch.indices.push(a-2,a-1,a,a-1,a+1,a);
      }
    }
  }
  Promise.all([
    fetch('./assets/santa-cruz-aerial.json').then(response=>{
      if(!response.ok) throw new Error('Map unavailable');
      return response.json();
    }),
    loadTexture()
  ]).then(([data,texture])=>{
    const nearest=nearestRoadPoint(data.features);
    if(!nearest) throw new Error('Calle Beni unavailable');
    landing=nearest;
    texture.colorSpace=T.SRGBColorSpace;
    satellite=new T.Mesh(new T.PlaneGeometry(40000,32000),
      new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}));
    satellite.rotation.x=-Math.PI/2;
    satellite.position.y=3;
    satellite.renderOrder=10;
    scene.add(satellite);
    for(const f of data.features) {
      if(f.kind==='urban') polygon(f.points,'urban',0xd7cfbb,-.85);
      else if(f.kind==='green') polygon(f.points,'green',0xb4c99f,-.65);
      else if(f.kind==='water') polygon(f.points,'water',0x92bdc7,-.55);
      else if(f.kind==='building') polygon(f.points,'buildings',0xb3aa94,.65);
      else {
        const kind=f.kind.replace(/_link$/,'');
        const major=['motorway','trunk','primary','secondary'].includes(kind);
        const ring=/anillo/i.test(f.name);
        const rank=major?2:kind==='tertiary'?1:0;
        const width=WIDTHS[kind]||7;
        const base=.02+rank*.18;
        const key=rank+(ring?'-ring':'');
        const expanded=ring?65:major?48:rank?24:11;
        road(f.points,'edge-'+key,ring?0xb5965d:0xb3b09c,base,width+2.2,expanded+5);
        road(f.points,'road-'+key,ring?0xf1d598:major?0xf5e6bc:0xf4f0df,base+.07,width,expanded);
      }
    }
    for(const batch of layers.values()) {
      if(!batch.indices.length) continue;
      const geometry=new T.BufferGeometry();
      geometry.setAttribute('position',new T.Float32BufferAttribute(batch.vertices,3));
      geometry.setIndex(batch.indices);
      if(batch.expanded) geometry.morphAttributes.position=[new T.Float32BufferAttribute(batch.expanded,3)];
      const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({color:batch.color,side:T.DoubleSide}));
      if(batch.expanded) roads.push(mesh);
      mapMeshes.push(mesh);
      scene.add(mesh);
    }
    ready=true;
  }).catch(error=>{ console.error('No se pudo cargar el mapa aéreo',error); failed=true; });

  return {
    get ready() { return ready; },
    get failed() { return failed; },
    get landing() {
      return [ORIGIN[0]-landing.z/METRES_PER_DEGREE, ORIGIN[1]+landing.x/EAST_SCALE];
    },
    render(renderer,t,aspect) {
      if(!ready) return false;
      const u=Math.max(0,Math.min(1,(t-1.5)/6.5));
      const ease=u*u*(3-2*u);
      const start=Math.min(23000,39000/aspect);
      const span=start*Math.pow(38/start,ease);
      const photoOpacity=Math.max(0,Math.min(1,(span-550)/550));
      satellite.visible=photoOpacity>0;
      satellite.material.opacity=photoOpacity;
      for(const mesh of mapMeshes) mesh.visible=photoOpacity<1;
      const exaggeration=Math.max(0,Math.min(1,Math.log(span/300)/Math.log(26000/300)));
      for(const mesh of roads) mesh.morphTargetInfluences[0]=exaggeration;
      const x=landing.x*ease, z=landing.z*ease;
      const tilt=Math.max(0,(ease-.77)/.23)*.52;
      const distance=Math.max(100,span*1.3);
      camera.left=-span*aspect/2; camera.right=span*aspect/2;
      camera.top=span/2; camera.bottom=-span/2;
      camera.updateProjectionMatrix();
      camera.up.set(0,0,-1);
      camera.position.set(x,distance*Math.cos(tilt),z+distance*Math.sin(tilt)+.001);
      camera.lookAt(x,0,z);
      renderer.render(scene,camera);
      return true;
    }
  };
}
