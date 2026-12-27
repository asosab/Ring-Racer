# Geografía del centro de Santa Cruz

`centro.json` contiene 457 segmentos viales y 6 plazas y parques identificados en el extracto de OpenStreetMap disponible en el proyecto. Los nombres y polígonos reflejan el mapa actual y no constituyen una reconstrucción histórica. Las fachadas y los detalles históricos requieren fuentes adicionales.

Las coordenadas `x`, `z` y `points` están en metros respecto de `origin`. El eje X crece hacia el este y Z hacia el sur. `lat` y `lon` son coordenadas geográficas WGS84 aproximadas. Los polígonos de plazas proceden del extracto proyectado. El límite es la envolvente convexa de las vías Cañoto, Uruguay, Argomosa y Viedma. Es una aproximación para el juego, no un límite catastral. Puede incluir pequeños sectores exteriores.

El Código municipal identifica esas cuatro avenidas como borde del primer anillo. [Código de Urbanismo y Obras, tomo III](https://www.gmsantacruz.gob.bo/pdf/Codigo_de_Urbanismo_y_Obras_TOMO_III.pdf). Datos cartográficos © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), bajo [ODbL](https://opendatacommons.org/licenses/odbl/1-0/). El extracto original proyectado no conservó los identificadores OSM ni la fecha de extracción. Una descarga nueva conserva los identificadores de las vías cuando existen.

Para guardar el catálogo en la base configurada del juego

```text
python geografia/almacen.py
```

El importador actualiza registros por ID en `geo_catalog`, `geo_roads` y `geo_landmarks`. Usa el adaptador MongoDB del juego cuando está configurado y SQLite en caso contrario. Repetir la importación no duplica registros. Los registros antiguos que ya no figuren en una versión nueva se conservan para evitar borrados implícitos. Para una prueba aislada

```text
python geografia/almacen.py --sqlite ruta/a/prueba.sqlite3
python -m unittest discover -s tests -p test_geografia.py
```

Para generar una nueva versión desde OpenStreetMap con acceso a Internet

```text
python geografia/obtener.py extracto.json
python geografia/construir.py extracto.json
```

Se deben revisar las diferencias de cobertura y el límite antes de sustituir el catálogo publicado. Las plazas sin nombre o registradas solo como nodos OSM no se incluyen. La atribución debe permanecer visible en el mapa del juego.
