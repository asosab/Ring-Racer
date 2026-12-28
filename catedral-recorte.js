// Recorta la superficie inclinada bajo los apoyos y abre el atrio de la maqueta.
// Los vértices nuevos interpolan las normales y las coordenadas de textura.
export function recortarBajoCampanarios(T,geometry,matrix) {
  const position=geometry.getAttribute('position'),index=geometry.index;
  const attributes=Object.entries(geometry.attributes);
  const values=attributes.map(([,a])=>{
    const out=[];
    for(let i=0;i<a.count;i++) for(let j=0;j<a.itemSize;j++) out.push(a.getComponent(i,j));
    return out;
  });
  const points=[],v=new T.Vector3();
  for(let i=0;i<position.count;i++) {
    v.fromBufferAttribute(position,i).applyMatrix4(matrix);points.push([v.x,v.y,v.z]);
  }
  function edge(a,b,t) {
    const id=points.length,pa=points[a],pb=points[b];
    points.push(pa.map((x,i)=>x+(pb[i]-x)*t));
    attributes.forEach(([,attr],k)=>{
      const n=attr.itemSize,buf=values[k];
      for(let j=0;j<n;j++) buf.push(buf[a*n+j]+(buf[b*n+j]-buf[a*n+j])*t);
    });
    return id;
  }
  function subtract(poly,planes) {
    const outside=[];
    let current=poly;
    for(const plane of planes) {
      if(current.length<3) break;
      const inside=[],out=[];
      for(let i=0;i<current.length;i++) {
        const a=current[i],b=current[(i+1)%current.length];
        const da=plane(points[a]),db=plane(points[b]);
        if(da<=0) inside.push(a); else out.push(a);
        if((da<=0)!==(db<=0)) {
          const e=edge(a,b,da/(da-db));inside.push(e);out.push(e);
        }
      }
      if(out.length>=3) outside.push(out);
      current=inside;
    }
    return outside;
  }
  const volume=(xmin,xmax,ymin,ymax,zmin,zmax)=>[
    p=>xmin-p[0],p=>p[0]-xmax,p=>ymin-p[1],p=>p[1]-ymax,p=>zmin-p[2],p=>p[2]-zmax
  ];
  const volumes=[
    volume(-49,-30,-1000,5.55,-1000,-9),
    volume(-49,-30,-1000,5.55,9,1000),
    volume(-49,-38.5,-1000,5.55,-9,9),
    volume(-1000,-38.9,-1000,22,-5.2,5.2),
    ...[-7,0,7].map(z=>{
      const r=z===0?1.8:1.3;
      return volume(-47.5,-34.5,.72,7,z-r,z+r);
    })
  ];
  const count=index?index.count:position.count,indices=[];
  for(let i=0;i+2<count;i+=3) {
    const tri=[0,1,2].map(j=>index?index.getX(i+j):i+j);
    let polys=[tri];
    for(const planes of volumes) {
      polys=polys.flatMap(poly=>{
        if(planes.some(p=>poly.every(id=>p(points[id])>=0))) return [poly];
        return subtract(poly,planes);
      });
    }
    for(const poly of polys) for(let j=1;j+1<poly.length;j++)
      indices.push(poly[0],poly[j],poly[j+1]);
  }
  const result=new T.BufferGeometry();
  attributes.forEach(([name,attr],i)=>result.setAttribute(name,new T.Float32BufferAttribute(values[i],attr.itemSize)));
  result.setIndex(indices);
  return result;
}

