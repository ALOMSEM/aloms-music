# ALOMS MUSIC

Reproductor de código abierto para Windows y Android. Escucha archivos propios y grabaciones con licencia abierta, organiza tu biblioteca y guarda las pistas autorizadas para escucharlas sin conexión. La app carece de anuncios, cuenta propia y cuota de reproducción.

## Descargar

En **Releases** encontrarás las compilaciones de cada versión y sus huellas SHA-256.

| Plataforma | Archivo | Requisitos |
| --- | --- | --- |
| Windows | `ALOMS-MUSIC-1.14-windows-x64.exe` | Windows 10 u 11 de 64 bits, .NET Framework 4.8 y [WebView2 Evergreen](https://developer.microsoft.com/microsoft-edge/webview2/) |
| Android | `ALOMS-MUSIC-1.14-android.apk` | Android 8 o posterior y Android System WebView actualizado |

El ejecutable de Windows es portátil y carece de firma de editor. El APK oficial conserva la firma de ALOMS, por lo que puede actualizar una instalación anterior firmada con la misma clave.

## Usar la app

- **Música abierta** incluye una colección inicial con créditos y licencia por grabación. **Buscar** encuentra grabaciones completas, artistas y álbumes. **Fichas** muestra referencias con enlace a sus fuentes.
- **Importar** añade archivos propios y copias de playlists. **Descargas** conserva las grabaciones autorizadas en el dispositivo y ofrece opciones de formato y calidad.
- **Vídeos → PeerTube** busca vídeos públicos de licencia abierta y los reproduce dentro de ALOMS, con un filtro para español. **En abierto** consulta Wikimedia Commons, y **Mis vídeos** abre archivos locales a pantalla completa. En Android también puedes pasar una consulta a YTDLnis y compartir un archivo guardado con ALOMS.
- **Letra** muestra letras sincronizadas o archivos LRC y TXT en modo de lectura.

## Desarrollo

La interfaz React se comparte entre la aplicación WinForms con WebView2 y la aplicación Android con AndroidX Media3. Consulta [cómo compilar](app/INSTRUCCIONES.md), [los créditos y la privacidad](app/CREDITOS-Y-PRIVACIDAD.md) y [cómo contribuir](CONTRIBUTING.md).

El código propio se publica bajo la [licencia MIT](LICENSE). Las bibliotecas, tipografías y grabaciones conservan sus licencias respectivas.
