# Referencias visuales del centro histórico

La escena interpreta Santa Cruz de la Sierra a comienzos del siglo XX. La casona del Altillo Beni toma como referencia su corredor de madera, los horcones, las puertas y ventanas de madera y las tejas musleras. Las casas vecinas son interpretaciones de la arquitectura tradicional. La distribución de fachadas es aproximada y no reproduce el catastro de 1910.

## Fuentes

- [Museo de la Ciudad Altillo Beni, Subalcaldía del Distrito 11](https://distritomunicipal11.gmsantacruz.gob.bo/museo-de-la-ciudad-altillo-beni). Fotografía municipal de la casona y descripción de sus elementos.
- [El altillo de la Beni es el único que conserva su diseño original](https://eju.tv/2014/09/el-altillo-de-la-beni-es-el-unico-que-conserva-su-diseno-original/). Fotografía histórica de referencia para el corredor.
- [Ministerio de Educación, Avanzamos n.º 8](https://www.minedu.gob.bo/files/publicaciones/unicom/Avanzamos/2024/08_Avanzamos_08_compressed.pdf), páginas 6 y 8. Describe el tipoy largo sin mangas, las flores, la camisa y el pantalón blancos, la pañoleta y el sombrero.
- [Sombrero de saó, Carlillasa, Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Sombreo_de_sa%C3%B3.jpg). Fotografía de referencia del tejido del sombrero.
- [Referencia fotográfica de tipoy](https://www.pinterest.com/pin/773422936028731890/) y [referencia fotográfica de vestimenta masculina](https://www.pinterest.com/pin/939352434758959924/). Son referencias contemporáneas de indumentaria. La autoría original de estas dos fotografías no se ha confirmado.
- [Ley de 9 de julio de 2007](https://www.gacetaoficialdebolivia.gob.bo/normas/verGratis_gob/1221). Reconoce el sombrero de saó como símbolo cultural cruceño.

Las fotografías se consultaron para orientar el trabajo en Tripo Studio. No se incluyen las fotografías de terceros en el proyecto. Los modelos generados son interpretaciones artísticas y pueden presentar diferencias de proporción, tejido y construcción respecto a las fuentes.

## Modelos e integración

| Archivo | Uso |
| --- | --- |
| `assets/altillo-fachada-tripo.glb` | Casona del Altillo en el centro y en la sortija |
| `assets/altillo-historico-tripo.glb` | Respaldo de la casona |
| `assets/papa-noel-camba-rig.glb` | Papá Noel con esqueleto para ajustar la postura |
| `assets/casa-crucena-tripo.glb` | Fachadas tradicionales de las calles |
| `assets/jinete-hombre-historico.glb` | Jinete, visitante y público con camisa blanca y sombrero |
| `assets/jinete-mujer-historica.glb` | Jinete, visitante y público con tipoy |
| `assets/sombrero-sao-tripo.glb` | Modelo independiente del sombrero de saó |

Las primeras conversiones de fotografía a modelo se hicieron en Tripo. Las fachadas resultantes perdieron partes del techo o incorporaron elementos de la calle. Para las versiones usadas en el juego se generaron nuevas casonas a partir de descripciones de las fotografías y de la fuente municipal. Los personajes del juego se generaron en pose neutra con la vestimenta de referencia y se riggearon en Tripo con el esqueleto Mixamo. El modelo independiente del sombrero proviene de la fotografía de Wikimedia Commons.

El Altillo se ajusta al espacio disponible en la escena. Las casas se reutilizan con instancias en el centro. Los espectadores de la sortija usan poses congeladas de los modelos riggeados para compartir geometría. Los jinetes conservan el ajuste de manos y piernas a la montura. Si un modelo no carga, se mantiene la representación de respaldo.

La fachada actual se generó en Tripo a partir de las dos fotografías proporcionadas. La escena añade una base de 1,72 m con una escalera lateral para elevar el corredor. La reconstrucción es aproximada. Papá Noel se riggeó en Tripo y se muestra con los brazos más próximos al cuerpo.

## Modelos compartidos

La rama [codex/tripo-personajes](https://github.com/asosab/Ring-Racer/tree/codex/tripo-personajes/assets/tripo-personajes) contiene los archivos de `assets/tripo-personajes/`. La aportación incluye Jinete camba, Mamanuela Camba, Papá Noel Camba, Percy y Caballo criollo. Se conservan los archivos originales para facilitar futuras adaptaciones.

La página [Plantillas](plantillas.html) permite ver cada modelo desde tres ángulos. Jinete camba se usa como jinete del juego. Mamanuela se riggeó en Tripo para usarla como jinete y visitante. Papá Noel aparece como invitado de la escena navideña. Percy lleva traje y pedestal en el modelo original, por lo que se muestra en la galería. El caballo compartido también se puede consultar allí.
