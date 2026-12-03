"""Offline English to Spanish captions using the Argos model and CTranslate2."""
from pathlib import Path
import re
from captions import align_cue

ROOT=Path(__file__).resolve().parent
_engine=None
_tokenizer=None

def translate_text(text):
    global _engine,_tokenizer
    if _engine is None:
        import ctranslate2
        import sentencepiece
        roots=list((ROOT/'traduccion-en-es').glob('*/sentencepiece.model'))
        if not roots: raise ValueError('Falta el modelo inglés a español. Ejecuta preparar_traduccion.py.')
        root=roots[0].parent
        _tokenizer=sentencepiece.SentencePieceProcessor(model_file=str(root/'sentencepiece.model'))
        _engine=ctranslate2.Translator(str(root/'model'),device='cpu',compute_type='int8',intra_threads=4)
    # Translate complete phrases rather than the three-word display chunks.
    phrases=[p.strip() for p in re.split(r'(?<=[.!?])\s+',text.strip()) if p.strip()]
    output=[]
    for phrase in phrases:
        tokens=_tokenizer.encode(phrase,out_type=str)
        translated=_engine.translate_batch([tokens],beam_size=4,replace_unknowns=True,max_decoding_length=512)[0]
        output.append(_tokenizer.decode(translated.hypotheses[0]).strip())
    return ' '.join(output)

def translate_clip(segments,start,end,check_cancel=lambda:None,translator=translate_text):
    translated=[]
    for segment in segments:
        check_cancel()
        words=[w for w in segment.get('words',[]) if w['end']>start and w['start']<end]
        if words:
            text=' '.join(w['word'].strip() for w in words)
            a=max(start,words[0]['start']);b=min(end,words[-1]['end'])
        elif segment['end']>start and segment['start']<end:
            text=segment['text'];a=max(start,segment['start']);b=min(end,segment['end'])
        else: continue
        if b<=a or not text.strip(): continue
        result=translator(text)
        check_cancel()
        if not result.strip(): raise ValueError('La traducción produjo un texto vacío. Revisa la transcripción original.')
        translated.append(dict(start=a,end=b,text=result,words=align_cue(result,a,b,[])))
    return translated
