# ClipLocal

Aplicación local para Windows que convierte videos en clips verticales 9:16 con subtítulos, composición y edición. No necesita claves de API ni servicios de pago. El procesamiento se realiza en tu equipo.

## Funciones

- Selección automática de fragmentos por transcripción o selección manual del inicio y final.
- Exportación MP4 H.264/AAC a 720 × 1280 y subtítulos SRT.
- Transcripción local con faster-whisper (Small o Base) y resaltado de palabras.
- Traducción local de subtítulos del inglés al español, conservando el audio original.
- Encuadre con fondo desenfocado, ajuste completo, recorte libre o composición de cámara y gameplay.
- Vista previa, textos y subtítulos con posición, colores, fondos y bordes configurables.
- Imágenes redimensionables, música, marca de agua, cortes y cancelación de exportación.

## Instalación en Windows

1. Instala Python 3.12 y activa su opción de añadir Python al PATH.
2. Instala FFmpeg y añade su carpeta `bin` al PATH. Comprueba que `ffmpeg -version` y `ffprobe -version` funcionan en una terminal nueva.
3. Descarga o clona este repositorio y abre la carpeta del proyecto.
4. Ejecuta **Abrir ClipLocal.cmd**. La primera ejecución crea el entorno virtual, instala dependencias y descarga los modelos. Necesita internet y espacio libre para esas descargas.
5. Abre <http://127.0.0.1:8765/>. Mantén abierta la ventana del programa mientras lo utilizas.

También puedes instalar y arrancar desde PowerShell:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe preparar.py
.\.venv\Scripts\python.exe app.py
```

Tras la instalación, la generación y traducción funcionan localmente sin conexión. Si falta el modelo de traducción, ejecuta `.\.venv\Scripts\python.exe preparar_traduccion.py` con conexión a internet.

## Uso

Sigue los pasos **Video → Tramo → Encuadre → Textos → Imágenes → Audio → Marca → Generar**. Puedes omitir imágenes, música y marca de agua, y desactivar los subtítulos. Después de generar, puedes corregir el SRT o abrir el editor de montaje.

Para traducir, en **Textos** elige el idioma del video **Inglés** y el idioma de los subtítulos **Español**. Revisa la traducción y la sincronización: los tiempos de las palabras traducidas se estiman dentro de cada frase.

Consulta [LEEME.md](LEEME.md) para instrucciones detalladas de edición.

## Datos y limitaciones

Los videos originales, recursos, transcripciones y resultados se guardan en `videos/`. Esta carpeta, los modelos y el entorno virtual están excluidos de Git. No se incluyen videos personales en el repositorio.

La aplicación escucha solo en `127.0.0.1` y está diseñada para uso local, con un trabajo a la vez. Publicar su código en GitHub no la convierte en un servicio web: GitHub Pages no ejecuta el servidor Python ni FFmpeg.

La selección automática usa heurísticas sobre el texto, no análisis visual de jugadas. Los subtítulos y traducciones pueden contener errores. El procesamiento usa CPU y puede tardar con videos largos. Los recortes son fijos y no siguen rostros.

## Componentes

Flask, FFmpeg, faster-whisper, CTranslate2 y SentencePiece. Los modelos Whisper y Argos se descargan por separado mediante los scripts de preparación; sus licencias pertenecen a sus respectivos autores.
