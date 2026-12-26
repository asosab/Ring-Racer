import * as T from 'three';

export function createCityIntro() {
  const scene = new T.Scene();
  scene.background = new T.Color(0x263e36);
  const camera = new T.PerspectiveCamera(42, 1, .1, 500);
  const ground = new T.Mesh(new T.PlaneGeometry(400,400), new T.MeshBasicMaterial({color:0x52664c}));
  ground.rotation.x = -Math.PI/2; scene.add(ground);
  const road = new T.MeshBasicMaterial({color:0xc9ae7c, side:T.DoubleSide});
  const minor = new T.MeshBasicMaterial({color:0x829174, side:T.DoubleSide});
  function ribbon(points, width, mat, closed=false) {
    const v = [], index = [];
    const pts = closed ? [...points, points[0]] : points;
    for (let i=0; i<pts.length; i++) {
      const prev = pts[i ? i-1 : closed ? pts.length-2 : 0];
      const next = pts[i < pts.length-1 ? i+1 : closed ? 1 : i];
      const dx = next[0]-prev[0], dz = next[1]-prev[1], length = Math.hypot(dx,dz)||1;
      const nx = -dz/length*width/2, nz = dx/length*width/2;
      v.push(pts[i][0]+nx,.12,pts[i][1]+nz,pts[i][0]-nx,.12,pts[i][1]-nz);
      if (i) { const a=i*2; index.push(a-2,a-1,a,a-1,a+1,a); }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(v,3)); geo.setIndex(index);
    scene.add(new T.Mesh(geo,mat));
  }
  for (let i=-6;i<=6;i++) {
    ribbon([[-60,i*8],[60,i*8+3]],.65,minor);
    ribbon([[i*8,-60],[i*8-3,60]],.65,minor);
  }
  const radii = [12,24,36,49];
  // Blocks between the avenues make the aerial plan legible as a city.
  const blocks = [];
  for(let x=-56;x<=56;x+=4) for(let z=-56;z<=56;z+=4) {
    const radius=Math.hypot(x,z/.91);
    if(radius<3 || radii.some(r=>Math.abs(radius-r)<2.1)) continue;
    const h=.15+((Math.abs(x*13+z*7)%11)/11)*.35;
    blocks.push([x,z,h]);
  }
  const roofs=new T.InstancedMesh(new T.BoxGeometry(2.3,1,2.3),
    new T.MeshBasicMaterial({color:0x9b7958}),blocks.length);
  const dummy=new T.Object3D();
  blocks.forEach(([x,z,h],i)=>{
    dummy.position.set(x,h/2,z);dummy.scale.set(1,h,1);dummy.updateMatrix();
    roofs.setMatrixAt(i,dummy.matrix);
  });
  scene.add(roofs);
  const labels = [];
  for (let k=0;k<radii.length;k++) {
    const r=radii[k], pts=[];
    for (let i=0;i<96;i++) {
      const a=i/96*Math.PI*2;
      const radius=r*(1+.065*Math.sin(a*3+.4)+.04*Math.cos(a*5));
      pts.push([Math.cos(a)*radius,Math.sin(a)*radius*.91]);
    }
    ribbon(pts,1.4,road,true);
    labels.push(new T.Vector3(r*.68,.3,-r*.68*.91));
  }
  const plaza = new T.Mesh(new T.BoxGeometry(3.2,.18,3.2),new T.MeshBasicMaterial({color:0x86a268}));
  plaza.position.y=.12; scene.add(plaza);
  const altillo = new T.Mesh(new T.BoxGeometry(.85,.5,1.2),new T.MeshBasicMaterial({color:0xe1a760}));
  altillo.position.set(1.1,.3,0); scene.add(altillo);
  return {
    render(renderer, t, aspect) {
      camera.aspect=aspect; camera.updateProjectionMatrix();
      const u=Math.min(1, Math.max(0,t/6.5));
      const ease=u*u*(3-2*u);
      const height=155*Math.pow(1-ease,1.5)+5;
      camera.position.set(-8*ease,height,12*ease+.01);
      camera.lookAt(1.1*ease,0,0);
      renderer.render(scene,camera);
      return labels.map(p => p.clone().project(camera));
    }
  };
}
