"""Reusable candidate naming sampler; language data and phonotactics supplied by caller."""
import random

def distance_one(a,b):
    a,b=a.lower(),b.lower()
    if abs(len(a)-len(b))>1: return False
    if len(a)==len(b): return sum(x!=y for x,y in zip(a,b))<=1
    if len(a)>len(b): a,b=b,a
    return any(b[:i]+b[i+1:]==a for i in range(len(b)))

def generate_with_profile(profile,count,seed=42,blocked=(),near=True, *, profiles, vowels, vowel_weights, onset_groups, syllable_factory, check, render_word):
    if profile not in profiles or not 1<=count<=10000: raise ValueError("invalid profile/count")
    rng=random.Random(seed)
    lengths,ends=profiles[profile]
    used=set(x.lower() for x in blocked)
    buckets={}
    for x in used: buckets.setdefault(len(x),set()).add(x)
    out=[]
    for _ in range(count*1000):
        n=rng.choices([1,2,3],lengths)[0]
        syllables=[]
        for i in range(n):
            u=rng.random()
            strong=(0.68 if i==0 else 0.30)
            onset=rng.choice(onset_groups[0] if u<strong else onset_groups[1] if u<strong+0.04 else onset_groups[2])
            vowel=rng.choices(list(vowels),vowel_weights)[0]
            tail=rng.choice(ends) if i==n-1 else rng.choice([""]*8+["н","р","в","к"])
            coda=() if tail in vowels else tuple(tail)
            if tail in vowels:
                vowel=tail
            syllables.append(syllable_factory(onset,vowel,coda))
        if check(syllables): continue
        w=render_word(syllables)
        if len(w)<3 or w in used: continue
        if near and any(distance_one(w,x) for k in range(len(w)-1,len(w)+2) for x in buckets.get(k,())): continue
        used.add(w); buckets.setdefault(len(w),set()).add(w)
        out.append({"form":w.capitalize(),"category":profile,"status":"candidate"})
        if len(out)==count: return out
    raise RuntimeError(f"Only {len(out)} forms; reduce count or relax near-match filter")

