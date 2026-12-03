"""One-time installation of the public Argos English to Spanish model."""
import json
import urllib.request
import zipfile
from pathlib import Path

ROOT=Path(__file__).resolve().parent

def prepare():
    target=ROOT/'traduccion-en-es'
    if (target/'listo').exists(): return
    with urllib.request.urlopen('https://raw.githubusercontent.com/argosopentech/argospm-index/main/index.json',timeout=60) as response:
        packages=json.load(response)
    package=next(p for p in packages if p['from_code']=='en' and p['to_code']=='es')
    url=next(link for link in package['links'] if link.startswith('https://'))
    target.mkdir(exist_ok=True)
    archive=target/'download.argosmodel'
    print('Descargando traducción local inglés a español…',flush=True)
    try: urllib.request.urlretrieve(url,archive)
    except urllib.error.HTTPError:
        url='https://data.argosopentech.com/argospm/v1/translate-en_es-1_0.argosmodel'
        urllib.request.urlretrieve(url,archive)
    package['download_url']=url
    with zipfile.ZipFile(archive) as z:
        for item in z.infolist():
            destination=(target/item.filename).resolve()
            if not destination.is_relative_to(target.resolve()): raise ValueError('Ruta inválida en el modelo.')
        z.extractall(target)
    (target/'origen.json').write_text(json.dumps(package,ensure_ascii=False,indent=2),encoding='utf-8')
    (target/'listo').write_text('ok')
    archive.unlink()
    print('Traducción instalada.',flush=True)

if __name__=='__main__': prepare()

