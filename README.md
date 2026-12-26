# Ring Racer

Juego 3D de la sortija inspirado en la calle Beni de Santa Cruz de la Sierra. La presentación pasa de una vista aérea de los cuatro anillos a una recreación de la casona del Altillo Beni.

## Jugar

Anotate junto a los caballos. Corren hasta cinco jinetes y se disputa una carrera por vez. Si ya hay cinco anotados, tu turno pasa a la siguiente. Mientras esperás, podés mirar desde la calle o desde el Altillo.

Si se anota una sola persona, se suman cuatro rivales automáticos. Con dos o más personas corren únicamente humanos. Mantené Mayús o Acelerar para ganar velocidad. Apuntá con el ratón y hacé clic al llegar al único anillo. También podés pulsar espacio para ensartar. A y D producen un roce de juego con un rival cercano y lo demoran brevemente. Gana quien ensarte primero. Si nadie lo logra, no hay ganador.

La calle se viste con guirnaldas y luces de Navidad. Los estallidos de los niños pueden acelerar o demorar brevemente a un caballo elegido al azar. El botón Sonido activa los efectos suaves de audio.

## Ejecutar

Con Python 3, desde esta carpeta ejecutá `python server.py` y abrí `http://localhost:8000`. Los jugadores que usan el mismo servidor comparten la carrera y la cola.

GitHub Pages sirve la versión estática. Allí se puede correr individualmente contra bots. Las carreras entre equipos distintos requieren ejecutar el servidor de partidas en un alojamiento que ejecute Python. El servidor no forma parte de GitHub Pages.

La versión actual usa nombres de juego para anotarse. El acceso por correo con código todavía no está integrado.

El servidor compartido guarda las carreras terminadas en una base SQLite llamada `ring-racer.sqlite3`. Por defecto queda en la carpeta hermana `ring-racer-data`. La variable `RING_RACER_DB` permite indicar otra ruta. Se guardan participantes, tiempos, resultados y efectos de la carrera. La versión estática de GitHub Pages no guarda carreras en el servidor.

## Visitantes y conversación en directo

Cada visitante conectado aparece con su nombre sobre el personaje. Puede pasear con las flechas o WASD, elegir la calle o el Altillo y mirar la carrera en curso. Al correr, su nombre aparece sobre el jinete. El chat bajo la escena comparte nombre y mensaje con los demás visitantes. El servidor conserva los últimos mensajes en SQLite y los muestra al volver a entrar.

La presencia y el chat se actualizan aproximadamente cada segundo. Para compartirlos entre dispositivos, todos deben abrir la página servida por la misma instancia de `server.py`. GitHub Pages por sí solo no ejecuta ese servidor y muestra el chat como desconectado.

La base todavía no vincula partidas a cuentas de correo. La instalación en Contabo está pendiente.

## Historia y geografía

La calle de tierra, las figuras, los puestos y los gestos son una recreación artística. La Subalcaldía del Distrito 11 vincula el corredor del Altillo con la sortija. Una crónica de El Deber menciona a Elvira y Candelaria entre las herederas residentes en 1916. Su aspecto y su presencia como espectadoras son interpretativos.

- [Museo de la Ciudad Altillo Beni](https://distritomunicipal11.gmsantacruz.gob.bo/museo-de-la-ciudad-altillo-beni)
- [Crónica de El Deber](https://eldeber.com.bo/santa-cruz/como-para-poner-la-piel-de-gallina-actividad-paranormal-en-el-centro-historico-cruceno_507492/)
- [Guía de Juegos Populares, Luis Darío Vásquez Rivero](https://www.soysantacruz.com.bo/SSCB_Contenidos.php?CualBasAux=sscb&CualForAux=general&CualOpcAux=21&CualSubOpcAux=CO-01_Sortija.&CualTabAux=juegospopulares)

El mapa del centro utiliza geometrías de [OpenStreetMap](https://www.openstreetmap.org/copyright), © sus colaboradores, bajo [ODbL](https://opendatacommons.org/licenses/odbl/1-0/). El extracto procesado está en `assets/centro.json`. Los anillos de la presentación son esquemáticos. Google Maps y Street View se consultaron como referencias visuales. No se incluyen sus imágenes.

## Recursos y pruebas

Los modelos de caballo y personaje se generaron en Tripo Studio y se exportaron en GLB con animaciones. Three.js se distribuye con su licencia en `vendor/LICENSE`.

La política de los bots se ajustó mediante simulaciones de reacción y puntería. Para repetir el ajuste ejecutá `python tools/train-bots.py`. El conversor `tools/build-map.py` espera un extracto OSM XML en `assets/centro.osm`. El área utilizada se obtiene en [OpenStreetMap](https://api.openstreetmap.org/api/0.6/map?bbox=-63.185,-17.785,-63.1785,-17.7765).

Para probar las reglas y los turnos ejecutá `python -m unittest discover -s tests -v`.

## Referencias visuales

La presentación muestra fotografías actuales de los dos primeros anillos. Sus autores y licencias figuran en [Créditos](assets/anillos/CREDITOS.md). El recorrido 3D posterior es esquemático.

El corredor del Altillo se inspira en la descripción municipal y en una fotografía de la fachada anterior a la restauración publicada por [Villa Magna](https://www.villamagna-aparthotel.com/altillo-beni.html). Su fecha exacta no está verificada. [Textos Urbanos](https://es.scribd.com/document/1010059092/Colegio-de-Arquitectos-Santa-Cruz-textos-Urbanos-2025-Baja), página 81, identifica un relevamiento de la Casa Arenales de 1974. No se ha verificado una fotografía de 1916. La premiación es una adaptación del juego.
