# ClipLocal

La interfaz está organizada en **Recorte**, **Texto** y **Formato**. El interruptor **Subtítulos**, encima de las pestañas, permite exportar con o sin subtítulos. Al desactivarlo se ocultan en la vista previa y no se integran en el MP4; el texto adicional permanece independiente. Puedes volver a activarlos sin perder sus ajustes. La transcripción y el SRT se conservan para permitir correcciones posteriores.

## Texto, colores y correcciones

Puedes **arrastrar directamente el texto adicional y los subtítulos** sobre la vista previa para moverlos por separado, tanto en el encuadre normal como en **Cámara + gameplay**. En los campos **X / Y** puedes introducir una posición precisa (0 a 100 %; corresponden al centro del bloque de texto). Si no ves el texto adicional, escríbelo primero. Los ajustes se guardan al exportar y también al crear una nueva versión de un clip existente. **Restablecer posiciones** vuelve a las ubicaciones predefinidas. Evita colocar textos largos demasiado cerca de los bordes, porque pueden quedar recortados.

En **Texto y estilo de subtítulos** puedes escribir un texto adicional (hasta 160 caracteres) que aparecerá durante todo el clip. Elige su color, tamaño y posición. También puedes cambiar el color y tamaño de los subtítulos y elegir borde negro, fondo negro o texto sin borde. La vista previa muestra una aproximación del estilo. Si el texto adicional y los subtítulos están en la misma zona, pueden superponerse.

Después de generar un clip, abre **Editar texto de los subtítulos** debajo del resultado. Corrige las palabras conservando las líneas de tiempo SRT. Puedes cambiar también el texto adicional y el estilo en los controles superiores. Pulsa **Guardar cambios y exportar**: se genera una nueva versión sin volver a transcribir; la versión anterior se conserva en su carpeta. Necesita que el archivo original siga guardado en la aplicación. Los colores y el texto adicional se integran en el MP4; el SRT contiene únicamente los subtítulos y sus tiempos.

## Cámara y gameplay en un mismo clip

En **Encuadre vertical**, elige **Composición · Cámara + gameplay**. Debajo aparecerá el editor:

1. En **Zona que quieres editar**, elige **Cámara** y pulsa **Dibujar un nuevo recorte**. Arrastra sobre el video original para rodear la cámara de la persona.
2. Selecciona **Gameplay** y dibuja el área del juego. Puedes dejar fuera la cámara original si el encuadre lo permite.
3. Elige **Cámara arriba · Gameplay abajo**, invierte el orden o utiliza la distribución libre. Ajusta el porcentaje de espacio para la cámara con el deslizador.
4. Mueve los cuadros en el resultado vertical y arrastra su esquina inferior derecha para redimensionarlos. También puedes introducir porcentajes precisos de posición y tamaño.
5. Elige **Llenar espacio** (puede cortar bordes) o **Mostrar recorte completo** (conserva la proporción y puede dejar bandas). Usa el reproductor del editor para revisar otros momentos.
6. Pulsa el botón de creación en las opciones superiores. Funciona tanto con selección automática de momentos como con un tramo manual.

Se exportan dos zonas del mismo video, con el audio original y los subtítulos en la posición elegida. En superposiciones, la cámara queda delante. Los recortes son fijos durante todo el clip: no hay seguimiento automático ni cambios de encuadre a lo largo del tiempo. Los marcos de colores y el texto de ejemplo no se exportan.

Abre **Abrir ClipLocal.cmd**. Se abre una aplicación en tu navegador en http://127.0.0.1:8765. Mantén la ventana de la aplicación abierta mientras procesa. Para cerrarla, cierra esa ventana.

1. Selecciona un video con voz.
2. Elige cantidad y duración aproximada de clips.
3. Pulsa **Crear mis clips**. Revisa y descarga los MP4.

Para elegir un tramo exacto, cambia **Selección del clip** a **Manual**. Escribe **Desde** y **Hasta** en segundos, mm:ss o hh:mm:ss (se admiten milésimas). También puedes usar **Usar instante actual** debajo de cada campo mientras revisas el video. **Reproducir tramo elegido** permite comprobarlo antes de exportar. Este modo produce un solo clip y transcribe únicamente ese tramo. Si no detecta voz en ese tramo, lo exporta sin subtítulos.

En **Posición de los subtítulos**, elige **Arriba**, **Centro** o **Abajo**. La vista previa muestra texto de ejemplo en una posición aproximada; los subtítulos reales se generan al procesar. Esta opción funciona tanto en modo automático como manual. La posición se integra en el MP4; el archivo SRT solo contiene texto y tiempos.

No requiere claves ni cobra por uso. La primera instalación requiere internet para descargar dependencias y el modelo Whisper base gratuito; el procesamiento posterior es local. No sube tus videos. Usa CPU, por lo que videos largos pueden tardar bastante.

Exporta H.264/AAC a 720 × 1280 con subtítulos integrados y archivos SRT separados. El encuadre predeterminado conserva el video completo sobre un fondo desenfocado y oscurecido. Puedes revisar el encuadre antes de procesar. También están disponibles el recorte central y las bandas negras. No hay seguimiento de rostros. Los subtítulos tienen márgenes laterales e inferiores para mejorar la lectura.

La selección puntúa fragmentos de la transcripción por contenido repetido, densidad verbal, palabras destacadas y cierre de frases. Es una heurística, no un juicio semántico de un modelo conversacional. Funciona mejor con entrevistas, explicaciones y podcasts; no identifica jugadas ni acción visual. Los subtítulos pueden tener errores. La cantidad solicitada es un máximo; evita clips superpuestos.

Los originales, transcripciones y clips quedan en **videos**. Puedes borrar las subcarpetas con la aplicación cerrada para liberar espacio. No hay borrado automático ni reanudación de trabajos interrumpidos. Se procesa un video a la vez, máximo 8 GB.

Requisitos: Windows, Python 3.12 y FFmpeg en PATH (ya disponibles en este equipo). En otro computador deben instalarse primero. Código: app.py y static/index.html.

Motor de transcripción: https://github.com/SYSTRAN/faster-whisper


Subtítulos palabra a palabra: se adaptó la agrupación de purffle-shorts (hasta 3 palabras, 20 caracteres salvo palabras largas, cortes por puntuación y pausas). Whisper local proporciona los tiempos del audio original. La palabra activa se resalta y aumenta ligeramente de tamaño. En Texto puedes elegir el color activo o bloques sin animación. El SRT conserva bloques completos; la animación queda incorporada al MP4. Al corregir texto se conservan los tiempos de las palabras coincidentes y se estiman los de las nuevas. No se usa edge-tts ni ninguna API. El proyecto de referencia no se modifica.

Recorte libre: en Formato selecciona Recorte libre · Editar con vista previa. Dibuja el área del original, arrastra el cuadro y cambia su tamaño desde la esquina inferior derecha. En el resultado puedes mover y redimensionar la imagen. Usa Reproducir y la barra de tiempo para revisar el video. Recorte centrado 9:16 selecciona una región vertical y Ocupar todo el lienzo expande su destino. Los recortes son fijos durante el clip; los subtítulos de la vista previa son ejemplos.


Editor de video: imágenes, música y cortes

1. Genera tu clip con el encuadre, texto y subtítulos deseados.
2. En Tus clips, pulsa «Editar video · Imágenes, música y cortes».
3. Añade hasta 8 imágenes PNG/JPG/WebP (20 MB y 16 megapíxeles cada una). Arrástralas en la vista previa o usa sus coordenadas. La esquina inferior derecha cambia su tamaño. Puedes ajustar opacidad, inicio/final y orden de superposición.
4. Añade una pista MP3/WAV/M4A/AAC/OGG/FLAC (hasta 200 MB). Ajusta los volúmenes del video y la música, el segundo inicial de la pista y el fundido de entrada/salida. La música se repite hasta completar la edición. La compatibilidad de escucha previa depende del navegador; MP3 y WAV son las opciones más compatibles.
5. Recorre el clip base, pulsa «Dividir aquí» y quita las partes que no quieras. También puedes escribir los tiempos de cada tramo. Se permiten hasta 20 tramos en orden cronológico. «Conservar todo» restablece los cortes. Los tiempos de las imágenes se refieren al clip base; la música sigue el tiempo del video resultante.
6. «Reproducir edición» muestra las imágenes y salta las partes eliminadas. Los marcos de selección no aparecen en el MP4.
7. «Exportar video editado» genera un nuevo MP4 9:16 y ajusta el SRT a los cortes. El resultado incluye «Modificar imágenes, música y cortes» para recuperar el montaje y exportar otra versión desde su clip base, sin acumular imágenes ni música duplicadas.

Los cambios del montaje se guardan al exportar; recargar antes de hacerlo descarta los cambios pendientes. Este editor trabaja sobre el clip generado: los textos y subtítulos ya están integrados y se deben corregir antes de abrir el montaje. No incluye transiciones, unión de distintos archivos de video ni cambios de velocidad. Todas las operaciones son locales y no consumen API.

Interfaz del estudio: Crear clip reúne la carga, recorte, subtítulos y encuadre. Mis clips muestra la última exportación y sus botones para editar o descargar. Montaje separa Imágenes, Audio y Cortes en pestañas con navegación por teclado. Puedes volver a Mis clips y regresar por la pestaña Montaje sin perder ajustes pendientes durante la sesión. Los ajustes se guardan de forma permanente al exportar; recargar la página descarta cambios pendientes.

Marca de agua: abre Montaje > Marca y activa Mostrar marca de agua. Escribe hasta 80 caracteres y ajusta color, tamaño, opacidad y borde. Elige una de las nueve posiciones rápidas, escribe las coordenadas o arrastra el texto en la vista previa. La marca aparece durante todo el video, encima de las imágenes. Exporta para guardar los ajustes; al modificar ese montaje puedes cambiarlos o desactivar la marca. Si el texto alcanza el borde, reduce el tamaño o cambia la posición. Todo se procesa localmente, sin API.

Flujo organizado: Crear clip sigue cinco pasos: Video, Tramo, Encuadre, Textos y Revisar. Usa Anterior y Continuar o los pasos superiores; los ajustes se conservan al navegar. El botón de generación aparece en Revisar junto con el resumen. Texto adicional y coordenadas precisas están agrupados por separado. Después de generar, abre Montaje: Cortes, Imágenes, Audio, Marca de agua y Exportar. Puedes saltar opciones que no necesites. El botón de exportación se encuentra en el último paso.

Creación y exportación integradas: Video → Tramo → Encuadre → Textos → Imágenes → Audio → Marca → Generar. Puedes añadir hasta 8 imágenes, una pista musical y una marca de agua antes de generar. Las imágenes y la marca aparecen durante todo el clip; en modo automático se aplican a todos los resultados. La música empieza de nuevo en cada clip. La vista previa permite mover imágenes y marca; el reproductor de música reproduce la pista original, y la mezcla se aplica al generar. Los ajustes se guardan con los resultados y se conservan al corregir subtítulos. El editor Montaje sigue disponible para cortes o cambios posteriores.

Apariencia de textos: en Textos puedes elegir colores rápidos o cualquier color con el selector. Tanto subtítulos como texto adicional admiten fondo de color con opacidad (0 a 100), espacio interior (0 a 24), borde de color y grosor (0 a 8). Selecciona Texto con fondo o Texto con borde para aplicar cada ajuste. Las combinaciones rápidas ofrecen blanco/negro, amarillo/negro, rosa, azul y crema. Los ajustes se incluyen en la vista previa y el MP4.

Restablecer y cancelar: cada apartado de creación dispone de un botón para volver a sus valores iniciales; se conserva el video seleccionado. Restablecer imágenes quita las imágenes añadidas y Restablecer audio quita la música. Durante el procesamiento aparece Cancelar exportación. Se detiene FFmpeg y se libera el trabajo; si Whisper está transcribiendo, la cancelación se completa al terminar el bloque actual. Durante la carga inicial, la solicitud se envía al recibir el identificador del trabajo. Los clips anteriores se conservan.

Tamaño de imágenes: en el paso Imágenes, selecciona una imagen y arrastra el cuadrado de la esquina inferior derecha de su marco para agrandarla o reducirla. El deslizador Tamaño de la imagen también conserva la proporción. Los campos Ancho y Alto permiten ajustar el cuadro por separado. El marco solo aparece mientras editas las imágenes y no se exporta.

Precisión de subtítulos: en Textos > Precisión de la transcripción, el modelo Small es la opción predeterminada de mayor capacidad; Base sigue disponible como opción rápida. Selecciona Español si el audio está en español o usa detección automática. El vocabulario opcional admite hasta 300 caracteres de nombres o términos que realmente se escuchan. Se usan tiempos por palabra, detección de voz y controles para reducir repeticiones en silencios. En recorte manual, la transcripción escucha un segundo de contexto a cada lado sin ampliar el clip exportado. Small tarda más y requiere más memoria; el audio no sale del equipo. Estos ajustes se aplican al generar nuevos clips, no modifican los ya exportados. Ejecuta preparar.py para instalar ambos modelos si faltan.

Subtítulos traducidos: en Textos, elige Idioma del video: Inglés (o Detectar automáticamente) e Idioma de los subtítulos: Español. Se conserva el audio original. La traducción inglés a español se realiza localmente con el modelo Argos y CTranslate2, sin API, y se incorpora al MP4 y SRT. Si el audio ya está en español, no se traduce. Otros idiomas de origen no están instalados para esta función. Se traducen frases antes de dividirlas en bloques; los tiempos de las palabras en español son estimados dentro de la frase original. Revisa nombres, expresiones y sincronización. Los clips anteriores no cambian. preparar_traduccion.py instala el modelo una sola vez con internet; generar clips no lo descarga ni envía su texto.
