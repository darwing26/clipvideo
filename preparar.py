from pathlib import Path
from faster_whisper.utils import download_model
root=Path(__file__).resolve().parent
for name,folder in [('base','modelo'),('small','modelo-small')]:
    target=root/folder
    if not (target/'listo').exists():
        print('Descargando modelo gratuito '+name+'. Solo se necesita una vez.')
        download_model(name,output_dir=str(target))
        (target/'listo').write_text('ok')
print('Modelos listos. Ya puedes usar ClipLocal sin conexión.')

from preparar_traduccion import prepare
prepare()
