# ALOMS MUSIC

Reproductor de código abierto para Windows y Android. Escucha música, mira vídeos de PeerTube dentro de ALOMS y organiza tus archivos en una biblioteca local. La app funciona sin anuncios, cuenta propia ni cuota de reproducción.

## Descargar

La [beta 1.15](https://github.com/ALOMSEM/aloms-music/releases/tag/v1.15) incluye ambos archivos, sus huellas SHA-256 y el código fuente.

| Plataforma | Archivo | Requisitos |
| --- | --- | --- |
| Windows | [Ejecutable portátil](https://github.com/ALOMSEM/aloms-music/releases/download/v1.15/ALOMS-MUSIC-1.15-windows-x64.exe) | Windows 10 u 11 de 64 bits, .NET Framework 4.8 y WebView2 Evergreen |
| Android | [APK firmado](https://github.com/ALOMSEM/aloms-music/releases/download/v1.15/ALOMS-MUSIC-1.15-android.apk) | Android 8 o posterior y Android System WebView actualizado |

En Windows, cierra ALOMS y sustituye el ejecutable anterior. El archivo portátil carece de firma de editor. En Android, abre el APK para actualizar una instalación oficial anterior. Ambas actualizaciones conservan la biblioteca local. [Guía de instalación y actualización](app/INSTRUCCIONES.md#empezar)

## Usar la app

- **Música abierta** incluye una colección inicial con créditos y licencia por grabación. **Buscar** encuentra grabaciones completas, artistas y álbumes. **Fichas** muestra referencias con enlace a sus fuentes.
- **Importar** añade archivos propios y copias de playlists. **Descargas** conserva las grabaciones autorizadas en el dispositivo y ofrece opciones de formato y calidad.
- **Vídeos → PeerTube** busca por título o tema. También puedes pegar un enlace de un servidor compatible y pulsar **Buscar**. Elige un resultado para verlo a pantalla completa dentro de ALOMS. El filtro **Español** se aplica al buscar por texto.
- **En abierto** consulta Wikimedia Commons. **Mis vídeos** abre archivos locales sin conexión. En Android también puedes pasar una consulta a YTDLnis y compartir con ALOMS un archivo que ya esté guardado.
- **Letra** muestra letras sincronizadas o archivos LRC y TXT en modo de lectura.

## Uso, privacidad y licencias

El código propio se publica bajo MIT. Los contenidos y las bibliotecas de terceros conservan sus licencias. La biblioteca queda en el dispositivo y las consultas en línea se envían a sus respectivas fuentes. [Condiciones de uso](app/CONDICIONES-DE-USO.md) · [Créditos y privacidad](app/CREDITOS-Y-PRIVACIDAD.md) · [Licencia MIT](LICENSE)

## Desarrollo

La interfaz React se comparte entre la aplicación WinForms con WebView2 y la aplicación Android con AndroidX Media3. [Compilar y probar](app/INSTRUCCIONES.md#compilación) · [Contribuir](CONTRIBUTING.md) · [Reportar un fallo](https://github.com/ALOMSEM/aloms-music/issues/new/choose)
