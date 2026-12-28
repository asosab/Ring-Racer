# Ring Racer

[Entra al juego en GitHub Pages](https://asosab.github.io/Ring-Racer/)

Repositorio: [asosab/Ring-Racer](https://github.com/asosab/Ring-Racer).

Recreación 3D del centro de Santa Cruz de la Sierra y de la sortija del Altillo Beni.

## Modos

- **Paseo**. Explorá las calles a caballo o a pie, visitá las plazas y subí al corredor del Altillo. Arrastrá la escena para mirar alrededor.
- **Postas**. Hasta cinco equipos recorren el circuito Altillo, Plaza 24 de Septiembre, Parque El Arenal y Altillo. Los relevos de montura se realizan al cruzar los puntos de control. Un jugador controla cada equipo.
- **Sortija**. Hasta cinco jinetes se disputan un único anillo. Desplazá el caballo libremente hacia el centro y apuntá la vara. Gana quien ensarte primero. Si nadie lo logra, no hay ganador.

Las carreras comparten una cola y se realizan de a una. Si se anota una sola persona, se agregan cuatro rivales automáticos. Los espectadores pueden recorrer el centro y anotarse al siguiente turno.

En la sortija, el dedo izquierdo gira y regula la marcha del caballo. El derecho apunta la vara y se suelta para ensartar. Con teclado se usan A y D para girar, Mayús para acelerar, flechas verticales y J y L para apuntar, y espacio para ensartar. En postas, W acelera, S frena y A y D desplazan la montura.

## Personajes

El nombre, el estilo, el color y la montura se guardan en el navegador. Cuando hay servidor compartido, se guarda también una copia del perfil en la base del juego. El perfil se recupera en ese navegador. La sincronización entre dispositivos mediante una cuenta de correo todavía no está integrada.

Los jinetes de Tripo se ajustan a la silla y conservan una banda del color elegido. El caballo Tripo dispone de una caminata y se usa en el paseo. Para el galope se usan monturas articuladas del juego. La fachada y el kiosco de Tripo se usan en la escenografía, con instancias y niveles de detalle.

## Ejecutar

Desde esta carpeta

~~~text
python server.py
~~~

Abrí `http://localhost:8000`. Para el servicio compartido, todos deben entrar al mismo servidor. GitHub Pages carga los datos compartidos desde la API de NodeLab (https://api.statetty.com/api/ring-racer/api/status). Las carreras, la presencia y el chat dependen de esa conexión. Si el servidor no responde, la sortija local sigue disponible contra bots. Los perfiles se guardan en el navegador y el acceso por código de correo sigue pendiente.

El servidor usa SQLite de forma predeterminada. Con MongoDB configurado mediante `RING_RACER_MONGO_URI`, selecciona la base independiente `ring-racer`. Al iniciar registra el catálogo geográfico y guarda carreras, mensajes y perfiles en esa base. NodeLab aloja únicamente la API de datos en `/api/ring-racer/api/`. La interfaz, los modelos y las páginas se publican en GitHub Pages.

## Vista inicial

La presentación comienza con una imagen real de Sentinel-2 del 3 de septiembre de 2026. Contains modified Copernicus Sentinel data 2026. Al acercarse, pasa a la geometría vial de OpenStreetMap y llega al punto de Calle Beni más cercano al Altillo. La imagen tiene una resolución de 10 metros por píxel. Su procedencia figura en `assets/santa-cruz-sentinel.json`. Se puede regenerar con `python tools/build-satellite.py` y las dependencias indicadas en el script.

## Catedral San Lorenzo

En **Explorar el centro**, elegí Catedral San Lorenzo en Destino y pulsá Ir al destino. Desde la calle podés subir los peldaños del atrio, acercarte a la puerta y entrar a pie al cruzar el umbral central. Dentro podés recorrer la nave y los pasillos y salir de nuevo a la plaza. Arrastrá para mirar y usá los controles de movimiento.

La ubicación se estimó a partir de la vía [302935722 de OpenStreetMap](https://www.openstreetmap.org/way/302935722). El exterior procede de la maqueta 3D proporcionada y se simplificó con gltfpack. El interior proporcionado se carga al entrar. Se corrigió la inclinación longitudinal de la maqueta para apoyarla sobre la calle. Los dos campanarios tienen bases de mampostería que llegan al suelo y se solapan con la maqueta. El atrio, la fachada central y los peldaños se interpretaron a partir de las fotografías de referencia. La escala, el acceso y las zonas transitables son aproximados. Los pasillos están delimitados para evitar atravesar los bancos.

## Cámara del centro

Al mirar hacia arriba, la cámara se mantiene a la altura de la cabeza del personaje o por encima. La altura se ajusta al caminar o montar y respeta la superficie de la calle, los peldaños y el balcón.

## Plaza 24 de Septiembre

El destino Plaza 24 de Septiembre lleva al monumento a Ignacio Warnes. Los senderos y las posiciones de las palmeras y los bancos proceden de OpenStreetMap. Los demás árboles y jardines son una interpretación visual. La figura fue generada con Tripo a partir de una fotografía de Wikimedia Commons. El pedestal se modeló por separado y la figura mira hacia la catedral. Las tres puertas del atrio permanecen abiertas.

La fotografía de referencia es [Ignacio Warnes (Plaza 24 de septiembre), de Anntoniodavila](https://commons.wikimedia.org/wiki/File:Ignacio_Warnes_(Plaza_24_de_septiembre).jpg), bajo [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Se recortó y retiró el fondo antes de generar el modelo. El modelo de la figura se distribuye bajo CC BY-SA 3.0. Para la forma del pedestal se consultó también [la fotografía de AriomPardo](https://commons.wikimedia.org/wiki/File:Plaza_24_de_Sep._Coronel_Ignacio_Warnes.jpg), bajo [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

## Datos y referencias

Las fuentes fotográficas y los modelos procesados con Tripo se describen en [Historia visual](HISTORIA-VISUAL.md).

El catálogo `geografia/centro.json` contiene 457 segmentos viales y seis plazas y parques. La geometría procede de OpenStreetMap y el límite del primer anillo es aproximado. Los edificios, los interiores y el aspecto histórico de las plazas son interpretaciones. El circuito de postas sigue las vías disponibles y pasa cerca de los centros de las plazas. El trazado no incorpora sentidos únicos ni diferencias de altura.

- [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)
- [Código municipal de Urbanismo y Obras](https://www.gmsantacruz.gob.bo/pdf/Codigo_de_Urbanismo_y_Obras_TOMO_III.pdf)
- [Museo de la Ciudad Altillo Beni](https://distritomunicipal11.gmsantacruz.gob.bo/museo-de-la-ciudad-altillo-beni)

Consultá `geografia/README.md`, `ESCENARIOS.md` y `PERSONAJES.md` para los datos y las referencias visuales.

## Pruebas

~~~text
python -m unittest discover -s tests
node --experimental-loader ./tests/three-loader.mjs --test tests/*.test.mjs
~~~
