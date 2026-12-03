"""Local caption timing, adapted from purffle-shorts' caption_chunks approach.

Uses the source video's Whisper words, never synthesized speech or an API.
"""
import re
from difflib import SequenceMatcher


def clip_words(segments, start, end):
    return [dict(word=w['word'].strip(), start=max(0, w['start']-start),
                 end=min(end-start, w['end']-start))
            for s in segments for w in s['words']
            if w['end'] > start and w['start'] < end and w['word'].strip()]


def caption_chunks(words, duration):
    chunks, current = [], []
    def flush():
        if current:
            chunks.append(dict(words=list(current), start=current[0]['start'], end=current[-1]['end']))
            current.clear()
    for word in words:
        if current and (len(current) >= 3 or
                        sum(len(w['word'])+1 for w in current)+len(word['word']) > 20 or
                        word['start']-current[-1]['end'] > .45):
            flush()
        current.append(word)
        if word['word'][-1:] in '.!?;:' or (word['word'][-1:] == ',' and len(current) >= 2):
            flush()
    flush()
    for i, chunk in enumerate(chunks):
        if i+1 < len(chunks):
            nxt = chunks[i+1]['start']
            chunk['end'] = nxt if nxt-chunk['end'] < .6 else chunk['end']+.25
        else:
            chunk['end'] = min(duration, chunk['end']+.4)
    return chunks


def align_cue(text, start, end, words):
    """Retain known word onsets; interpolate corrections between matched words."""
    tokens = text.split()
    if not tokens:
        return []
    available = [w for w in words if w['start'] < end and w['end'] > start]
    norm = lambda t: re.sub(r'\W+', '', t).casefold()
    times = [None]*len(tokens)
    matcher = SequenceMatcher(None, [norm(t) for t in tokens],
                              [norm(w['word']) for w in available], autojunk=False)
    for block in matcher.get_matching_blocks():
        for j in range(block.size):
            times[block.a+j] = max(start, min(end, available[block.b+j]['start']))
    i = 0
    while i < len(tokens):
        if times[i] is not None:
            i += 1
            continue
        first = i
        while i < len(tokens) and times[i] is None:
            i += 1
        # Include the preceding token in the estimated interval to give it time.
        left = first-1 if first else first
        a = times[left] if first else start
        b = times[i] if i < len(tokens) else end
        weights = [max(1, len(norm(t)))+2 for t in tokens[left:i]]
        total, offset = sum(weights), 0
        for j, weight in enumerate(weights, left):
            if times[j] is None:
                times[j] = a+(b-a)*offset/total
            offset += weight
    return [dict(word=t, start=times[i], end=times[i+1] if i+1 < len(times) else end)
            for i, t in enumerate(tokens)]
