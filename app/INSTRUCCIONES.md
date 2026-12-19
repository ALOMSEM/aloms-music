# ALOMS MUSIC 1.16

Reproductor de Windows y Android con biblioteca local y un catálogo en línea de grabaciones completas con licencia abierta. La aplicación no tiene anuncios, pagos, contador de saltos ni registro propio. Los catálogos externos determinan las grabaciones, calidades y permisos disponibles.

## Empezar

1. En Windows 10 u 11 x64, abre el ejecutable portátil con el runtime WebView2 Evergreen disponible. En Android 8 o posterior instala el APK y usa un Android System WebView actualizado. [Descargas de ALOMS](https://github.com/ALOMSEM/aloms-music/releases) · [WebView2 Evergreen](https://developer.microsoft.com/microsoft-edge/webview2/)
2. En **Inicio**, abre **Grabaciones abiertas** para explorar la selección inicial con 55 fichas y sus créditos. En **Importar**, elige música del dispositivo o una lista. Los archivos se copian al almacenamiento privado de ALOMS.
3. En **Buscar**, escribe un título o artista. **Canciones** reúne las grabaciones completas y **Fichas** muestra títulos de referencia con acceso a su fuente y a la búsqueda de audio. Los filtros **Artistas** y **Álbumes** también muestran sus fichas. Las canciones que puedes guardar están en **Descargables**. Las grabaciones abiertas tienen enlaces a sus créditos y a la licencia en el menú de pista. Las referencias externas guardadas permanecen separadas en **Tu biblioteca → Referencias**.
4. Si actualizas en Android, abre el APK oficial y acepta **Actualizar** en el instalador. En Windows, cierra la app, incluida la instancia de la bandeja si está activa, y sustituye el ejecutable por el nuevo. La biblioteca permanece en el dispositivo.

## Ajustes de audio

- **Audio → Calidad del streaming** permite elegir estándar, priorizar el original o preferir una versión sin pérdida cuando la fuente la ofrece. Si una grabación solo tiene un archivo, se reproduce ese archivo. Puedes activar la vuelta automática a la calidad de la fuente si la versión alternativa falla.
- **Grabación actual** muestra los datos disponibles del archivo o flujo, incluidos los kHz, kb/s, canales y profundidad de bits. La frecuencia final de tus altavoces o auriculares depende del sistema. Convertir un MP3 a más kHz o kb/s no recupera señal.
- **Ecualizador** incluye seis bandas de 60 Hz a 15 kHz, cinco preajustes y ajuste manual. Actívalo y vuelve a iniciar la canción. En Windows procesa archivos del equipo y descargas. El fundido de Windows usa el motor nativo y se aplica con el ecualizador desactivado. En Android el ecualizador se ejecuta en el motor nativo.
- **Almacenamiento → Calidad de descarga** guarda el archivo disponible tal como se ofrece o crea una copia MP3 de hasta 96, 160 o 320 kb/s a 32, 44,1 o 48 kHz. Solo se ofrecen copias de grabaciones con una licencia compatible. Si el dispositivo no puede convertir un archivo, se guarda la copia original y se comunica el resultado. Los formatos y la calidad guardados se pueden consultar al reproducir la descarga.
- La normalización actúa en archivos locales compatibles. También puedes cambiar el nivel de volumen, la velocidad, el tono, el temporizador y el fundido. La sesión privada pausa el historial local.

## Tu biblioteca

Busca dentro de una playlist, reordena las canciones y usa **Reproducir a continuación**. Puedes exportar una copia JSON de tus playlists e importarla en otro dispositivo. Para recuperar las pistas locales de esa copia, importa también los mismos archivos originales. Las descargas previas se conservan como archivos locales.

En Windows puedes mantener la música al cerrar la ventana y abrir Ajustes con Ctrl + coma.

## Vídeos y letras

- Abre **Vídeos → En abierto** y busca por título o tema, o pega la URL de una ficha de vídeo de Wikimedia Commons. Abre el resultado y pulsa **Guardar vídeo** para verlo sin conexión. Puedes cancelar el guardado en curso. El límite de copia desde el catálogo es de 150 MB por archivo. El reproductor incluye controles de volumen, avance y pantalla completa. Usa **Esc** en Windows o **Atrás** en Android para salir de pantalla completa.
- En **Mis vídeos** encuentras tus importaciones y las copias guardadas con sus créditos. En Windows, **Ctrl + K** enfoca el buscador de la pantalla actual.
- Usa **Importar vídeos** para guardar tus archivos. En Android también puedes compartir un archivo de vídeo desde otra app y elegir **ALOMS MUSIC**. En Windows puedes arrastrar vídeos a la ventana. Las copias del dispositivo aparecen en **Mis vídeos** y funcionan sin conexión. Puedes quitar la copia de ALOMS desde el reproductor. MP4 y WebM son los formatos recomendados.
- En el reproductor ampliado, **Letra** busca la letra de la grabación. Cuando hay tiempos sincronizados, la app sigue la canción y al pulsar una línea salta a ese momento. También puedes abrir un archivo LRC o TXT cuando falta la letra. Las letras son de solo lectura y **Ajustes → Audio → Letras en línea** controla las consultas.

## Compilación

Clona el repositorio o extrae el ZIP del código fuente. Abre PowerShell en la carpeta que contiene `app`. Instala Node.js 24.

```powershell
npm ci --prefix app --ignore-scripts
node app/build.mjs
```

Para Windows, extrae el [paquete WebView2 1.0.4022.49](https://www.nuget.org/packages/Microsoft.Web.WebView2/1.0.4022.49) en WebView2 junto a app y ejecuta `./app/windows/build.ps1 -Destination ./salida`. Para Android, usa JDK 17, Gradle 8.9, Android SDK 35 y Build Tools 35.0.0. Ejecuta `./app/android/build.ps1 -Destination ./salida` con las rutas del SDK y JDK si difieren de las predeterminadas. Añade `-Unsigned` para comprobar la compilación sin firmar. Para firmar con una clave local, indica `-SigningDirectory` y mantén ese directorio fuera del repositorio. La firma de distribución de ALOMS se conserva fuera del código público.

Ejecuta `node app/public-qa.mjs` para probar la cola vacía, la importación y la reproducción local. Usa `node app/video-ui-qa.mjs` para comprobar la búsqueda de vídeos por texto y enlace, el guardado, los créditos y el modo sin conexión. Estas pruebas usan Chrome. Para pruebas manuales en un teléfono Android, la opción `-TestBuild` genera una instalación separada con su propia biblioteca.

## Créditos

Consulta **CREDITOS-Y-PRIVACIDAD.md** para ver los servicios y bibliotecas. El codificador MP3 se carga por separado y su código fuente exacto se proporciona en el ZIP de proyecto. El disco instrumental incluido y el arte fueron creados para este proyecto.
