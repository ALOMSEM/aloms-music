# ALOMS MUSIC

Reproductor de código abierto para Windows y Android. Escucha música, mira vídeos de licencia abierta y organiza tus archivos en una biblioteca local. La app funciona sin anuncios, cuenta propia ni cuota de reproducción.

## Descargar

En [versiones publicadas](https://github.com/ALOMSEM/aloms-music/releases) encontrarás ambos archivos, sus huellas SHA-256 y el código fuente.

| Plataforma | Archivo | Requisitos |
| --- | --- | --- |
| Windows | Ejecutable portátil (.exe) | Windows 10 u 11 de 64 bits, .NET Framework 4.8 y WebView2 Evergreen |
| Android | APK firmado | Android 8 o posterior y Android System WebView actualizado |

En Windows, cierra ALOMS y sustituye el ejecutable anterior. El archivo portátil carece de firma de editor. En Android, abre el APK para actualizar una instalación oficial anterior. Ambas actualizaciones conservan la biblioteca local. [Guía de instalación y actualización](app/INSTRUCCIONES.md#empezar)

## Usar la app

- **Buscar** encuentra canciones completas, artistas y álbumes. Al pulsar una canción se reproduce su archivo. **Fichas** reúne información de catálogo en una pestaña aparte.
- **Importar** añade archivos propios y copias de playlists. **Descargas** conserva las grabaciones autorizadas en el dispositivo y ofrece opciones de formato y calidad.
- **Vídeos → En abierto** busca por título o tema y admite enlaces de fichas compatibles. También puedes pasar de una búsqueda de música a **Vídeos** con el mismo texto. Abre un resultado para verlo a pantalla completa. El botón **Guardar vídeo** aparece cuando la licencia admite una copia.
- **Mis vídeos** abre tus archivos importados y las copias guardadas, con sus créditos si proceden del catálogo.
- **Letra** muestra letras sincronizadas o archivos LRC y TXT en modo de lectura.

## Uso, privacidad y licencias

El código propio se publica bajo MIT. Los contenidos y las bibliotecas de terceros conservan sus licencias. La biblioteca queda en el dispositivo y las consultas en línea se envían a sus respectivas fuentes. [Condiciones de uso](app/CONDICIONES-DE-USO.md) · [Créditos y privacidad](app/CREDITOS-Y-PRIVACIDAD.md) · [Licencia MIT](LICENSE)

## Desarrollo

La interfaz React se comparte entre la aplicación WinForms con WebView2 y la aplicación Android con AndroidX Media3. [Compilar y probar](app/INSTRUCCIONES.md#compilación) · [Contribuir](CONTRIBUTING.md) · [Reportar un fallo](https://github.com/ALOMSEM/aloms-music/issues/new/choose)
