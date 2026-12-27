# Escenarios del centro

`centro-escenarios.js` crea geometría estática del centro a partir de
`geografia/centro.json`. Las coordenadas locales están expresadas en metros,
con X hacia el este y Z hacia el sur.

```js
import {createCentroEscenarios, createFacadeLayout} from './centro-escenarios.js';
const data = await fetch('./geografia/centro.json').then(r => r.json());
const facades = createFacadeLayout(data.roads, {landmarks:data.landmarks});
const scenery = createCentroEscenarios(THREE, scene, {
  landmarks:data.landmarks, facades, models:{}
});
// En el bucle de renderizado
scenery.userData.update(camera);
```

Las fachadas se distribuyen en ambos lados de las vías, evitando cruces y
plazas mediante una aproximación geométrica. Son una interpretación de casas
coloniales, sin pretensión de representar el catastro histórico. Las plazas
usan los polígonos de OpenStreetMap y una interpretación estilizada de sus
senderos, monumentos y vegetación.

## Modelos de Tripo

Se pueden sustituir las geometrías procedurales por escenas GLB ya cargadas
con `GLTFLoader`. Pasar sus objetos `gltf.scene` en el diccionario `models`.
Las claves de plazas son sus identificadores geográficos, por ejemplo
`plaza-24-de-septiembre` y `parque-el-arenal`. Para las casas se admiten
`facade-0`, `facade-1`, `facade-2` y una clave general `facade`.
El módulo ajusta el modelo conservando su proporción y sitúa su base en el
suelo. La fachada del modelo debe mirar hacia +Z. Conviene usar modelos de
pocos polígonos para edificios repetidos.

El GLB de fachada incluido usa compresión meshopt. El ejemplo de carga es

```js
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';
import {MeshoptDecoder} from './vendor/meshopt_decoder.module.js';
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const facade = await loader.loadAsync('./assets/fachada-crucena-tripo.glb');
const scenery = createCentroEscenarios(THREE, scene, {
  landmarks:data.landmarks,
  facades:createFacadeLayout(data.roads, {landmarks:data.landmarks}),
  models:{facade:facade.scene}
});
```

Las fachadas rígidas se instancian por zona y por malla. A mayor distancia
se muestran volúmenes procedurales. Para un quiosco se puede pasar
`models.kiosco`. Su posición esquemática admite el desplazamiento local
`kioscoOffset: [x,z]` en el registro de la plaza.

Los modelos todavía no incluidos deben exportarse desde Tripo y guardarse
en el proyecto antes de cargarlos. Las fachadas procedurales permanecen
disponibles mientras tanto. La geometría procedural se agrupa por zonas,
usa instancias y reduce los detalles de las casas lejanas.

## Prueba

```sh
node --experimental-loader ./tests/three-loader.mjs ./tests/centro-escenarios.test.mjs
```

## Visitantes y cámara

`centro-presencia.js` recibe una lista de visitantes con `id`, `name`, `x`,
`z`, `y` opcional, `yaw` opcional, `riding` y `appearance`. La altura `y`
representa el suelo bajo sus pies. Si falta, se usan 0 o 0,84 m para
`area: 'balcony'`. El ángulo cero apunta al este y aumenta hacia el sur.

```js
import {createCentroPresencia} from './centro-presencia.js';
import {createCentroCamera} from './centro-camara.js';
const people = createCentroPresencia(THREE, scene, canvas.parentElement);
const orbit = createCentroCamera(camera, canvas);
// Al recibir una actualización
people.update(visitors, selfId);
// En cada frame
orbit.update({x,y,z});
people.render(camera, dt);
```

El contenedor de etiquetas debe coincidir con la superficie del canvas y
tener posición relativa. La cámara acepta arrastre de ratón o táctil y
rueda para acercar. `orbit.getYaw()` devuelve el rumbo. Se pueden liberar
ambos módulos con `dispose()`.
