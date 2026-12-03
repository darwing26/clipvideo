"""Validated settings for local speech recognition."""
import json

def settings(raw=None):
    try:
        data=json.loads(raw) if isinstance(raw,str) else raw or {}
        if not isinstance(data,dict): raise ValueError()
        quality=data.get('quality','accurate');language=data.get('language','auto');vocabulary=data.get('vocabulary','')
        if quality not in ['accurate','fast'] or language not in ['auto','es','en','pt','fr','de','it']: raise ValueError()
        target=data.get('subtitle_language','original')
        if target not in ['original','es']: raise ValueError()
        if target=='es' and language not in ['auto','en','es']: raise ValueError()
        if not isinstance(vocabulary,str) or len(vocabulary)>300: raise ValueError()
        return dict(quality=quality,language=language,vocabulary=vocabulary.strip(),subtitle_language=target)
    except (ValueError,TypeError): raise ValueError('Revisa el modelo, idioma y vocabulario (máximo 300 caracteres). La traducción al español admite audio en inglés o español.')

def decode_options(config):
    return dict(language=None if config['language']=='auto' else config['language'],task='transcribe',
                beam_size=5,word_timestamps=True,vad_filter=True,
                vad_parameters=dict(min_silence_duration_ms=700,speech_pad_ms=400),
                condition_on_previous_text=False,temperature=(0.0,0.2,0.4),
                hallucination_silence_threshold=2.0,
                language_detection_segments=3,
                hotwords=config['vocabulary'] or None)
