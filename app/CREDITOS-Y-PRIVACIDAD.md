# Créditos y privacidad de ALOMS MUSIC 1.17

## Tu biblioteca

Los audios y vídeos importados, las descargas, las playlists, los ajustes, las letras locales y el historial de ALOMS se guardan en la aplicación del dispositivo. ALOMS carece de cuenta propia, anuncios y analítica propia. El modo sin conexión usa los archivos disponibles en el dispositivo. La sesión privada pausa el historial local, mientras que los servicios remotos siguen recibiendo las solicitudes necesarias si reproduces en línea.

Las copias de playlists contienen títulos y referencias. Los archivos de música se guardan aparte. Puedes borrar el historial, caché y descargas desde los controles correspondientes. Desinstalar la app de Android borra su almacenamiento privado. En Windows, la biblioteca se guarda en el perfil local de ALOMS MUSIC.

## Fuentes de las grabaciones

El catálogo abierto consulta Openverse y Wikimedia Commons. Cuando buscas o reproduces en línea, estas consultas o solicitudes de audio y portadas llegan a los servidores de esos catálogos y de la fuente de la grabación. Al revisar determinados enlaces externos también se solicita su ficha o portada. Esos sitios se rigen por sus propias condiciones y políticas.

La app consulta también la colección Netlabels de Internet Archive para buscar grabaciones y vídeos de sellos independientes. El archivo recibe los términos de búsqueda y las solicitudes de los archivos elegidos. Las fichas deben indicar una licencia compatible y muestran el crédito y la licencia de origen. [Colección Netlabels](https://archive.org/details/netlabels) · [API de metadatos de Internet Archive](https://archive.org/developers/md-read.html)

Cuando está activada la opción **Fichas de catálogo**, las búsquedas de títulos, artistas o álbumes también consultan el índice público de Deezer. ALOMS usa los metadatos de esas fichas y enlaza a su origen. Puedes desactivar esa consulta en **Ajustes → Búsqueda**.

Cada grabación abierta enlaza a su ficha de origen y su licencia desde el menú de pista. El autor corresponde a la grabación acreditada. La copia MP3, si está disponible, describe el formato realmente guardado.

- [Openverse y sus fuentes](https://docs.openverse.org/api/reference/made_with_ov.html)
- [Licencias de Wikimedia Commons](https://commons.wikimedia.org/wiki/Commons:Licensing)
- [Licencias Creative Commons de Jamendo](https://support-artist.jamendo.com/creative-commons-explained)
- «Lofi House», AstroShroom, [ficha de origen](https://www.jamendo.com/track/1356703) · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)
- «Sonata para piano n.º 10, K. 330 · III. Allegretto», Mozart, interpretación de Vadim Chaimovich, [ficha y licencia](https://commons.wikimedia.org/wiki/File:Mozart,_Wolfgang_Amadeus_%E2%80%94_Piano_Sonata_No._10_in_C_major,_K._330%2C_3rd_movement_%E2%80%94_Vadim_Chaimovich_%E2%80%94_Musopen_-8825.mp3)
- «Sonata para dos pianos, K. 448 · I. Allegro con spirito», Mozart, grabada por Alton con otro intérprete, [ficha de origen](https://commons.wikimedia.org/wiki/File:Mozart_K448.ogg) · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)

## Vídeos y letras

**En abierto** envía a Wikimedia Commons el texto de búsqueda o el nombre del archivo obtenido de una ficha compatible. El enlace pegado se procesa en el dispositivo y se omiten sus parámetros y fragmentos. Las miniaturas, la reproducción y las copias guardadas se solicitan a la fuente pública del archivo. Cada copia conserva el crédito, la licencia y el enlace original en **Mis vídeos**. El ahorro de datos omite las miniaturas externas y la precarga de vídeo. [Licencias y reutilización de Wikimedia Commons](https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia/en)

Si **Letras en línea** está habilitado, al abrir Letra ALOMS envía el título, artista y, cuando están disponibles para la consulta exacta, el álbum y la duración a [LRCLIB](https://lrclib.net/docs). La app conserva los resultados en memoria durante la sesión. Las consultas de letras se desactivan en modo sin conexión y sesión privada. Los archivos LRC y TXT que adjuntas se guardan en el dispositivo.

## Software de terceros

Las bibliotecas de interfaz y las tipografías conservan sus avisos y licencias en la carpeta app/web del código fuente. En Android se utiliza AndroidX Media3, bajo Apache 2.0. En Windows se usa el runtime oficial WebView2 y las bibliotecas de su SDK con sus licencias reproducidas en los recursos de la app.

El codificador MP3 es **@breezystack/lamejs 1.2.7**, una versión JavaScript de LAME. Se distribuye sin cambios como el módulo independiente app/web/lamejs.js, bajo LGPL-3.0. El aviso se encuentra en app/web/lamejs-license.txt y el archivo **lamejs-1.2.7-source.zip** contiene el código de la revisión publicada. Para usar una versión compatible del módulo, sustituye ese archivo con un módulo que exporte Mp3Encoder antes de empaquetar la app. El resto de ALOMS se compila por separado. [Revisión exacta del codificador](https://github.com/shijinyu/lamejs/tree/1fb0ef5fa177413107e2e107d054a9b994e3f79c)

El código propio se distribuye bajo la licencia MIT. Las ilustraciones y el icono se crearon para ALOMS MUSIC. La importación CSV usa una implementación propia compatible con listas exportadas por otras aplicaciones.

La selección de **Grabaciones abiertas** agrupa 55 fichas de música clásica, folk, piano y otras grabaciones. Cada grabación enlaza con su ficha original y su licencia. Los archivos de audio se reproducen desde su fuente.
