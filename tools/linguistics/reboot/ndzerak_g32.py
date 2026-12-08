"""G32.4 naming and morphology tools. Candidate generation, not canon."""
import argparse
import csv
import json
import random
import re
from pathlib import Path
from phonotactics import Syllable, check_word, render, V1_COMMON_CHITTER, V1_RARE_CHITTER, V1_SIMPLE

DIR = Path(__file__).resolve().parent
VOWELS = "аэиоуе"
CATALOGS = {
    "personal_names_G26_catalog_100.md": "person",
    "planet_names_G27_catalog_100.md": "planet",
    "star_names_G27_catalog_50.md": "star",
    "moon_sector_constellation_names_G27.md": "region",
    "geography_city_names_G28.md": "geography",
    "flora_fauna_names_G29.md": "biology",
    "institution_ship_names_G30.md": "institution",
    "cultural_terms_idioms_insults_G31.md": "culture",
}
SECTIONS = {"Спутники":"moon","Секторы и созвездия":"region",
    "География":"geography","Города":"city","Флора":"flora","Фауна":"fauna",
    "Учреждения":"institution","Корабельные серии":"ship","Термины":"term",
    "Идиомы":"idiom","Ругательства и упрёки":"insult"}
# Weights are engineering targets, not historical speech frequencies.
PROFILES = {
    "person": ((4,85,11), ["н"]*7+["р"]*5+["в"]*3+["т","ц","к","ш"]),
    "planet": ((0,35,65), ["н","р","ц","у","т","в","к","г","а","э","и","о"]),
    "star": ((56,44,0), ["к","ц","т","ш"]*5+["г","р","в","рк","нц","цк"]),
    "moon": ((0,87,13), ["у","о","и"]*5+["к","нц"]),
    "city": ((0,30,70), ["р","а","т","э","к","н","о"]),
    "region": ((0,25,75), ["н","р","и","о","у","т"]),
    "geography": ((0,30,70), ["н","р","т","о","у"]),
    "ship": ((0,55,45), ["к","т","р","н","в","ц","рк","цк"]),
    "root": ((35,55,10), ["","н","р","в","к","т","ц","ш"]),
}
COUNTABLE = {"цворэт","цвэк","мцэр","нэдар","цраг","кцуват","мцэнот","пцувак"}
EXCEPTIONS = {"лдзо","цнэ","врэц","дзэкт","звэран","цзен","пзотц",
              "дзэх","пцарх","цхур","дзрух","кцрах"}

def registry(directory=DIR):
    result = {}
    raw = (directory/"active_lexicon_register_G17_2026-11-26.md").read_text(encoding="utf-8")
    for line in raw.splitlines():
        p = [x.strip() for x in line.split("|")]
        if len(p)>=7 and re.fullmatch(r"\*\*[а-яё]+\*\*",p[1],re.I):
            result[p[1][2:-2].lower()] = {"pos":p[2],"meaning":p[3],"status":p[4]}
    return result

def catalog(directory=DIR):
    rows=[]
    for file,default in CATALOGS.items():
        group=default
        for line in (directory/file).read_text(encoding="utf-8").splitlines():
            if line.startswith("## "): group=SECTIONS.get(line[3:],group)
            p=[x.strip() for x in line.split("|")]
            if len(p)<4: continue
            if p[1].isdigit(): word=p[2]
            elif file.startswith("geography_city") and re.fullmatch("[А-ЯЁ][а-яё]+",p[1]) and p[1]!="Название": word=p[1]
            else: continue
            rows.append({"category":group,"form":word,"source":file,"source_fields":p[3:-1] if p[1].isdigit() else p[2:-1],"status":"catalog_entry_review_source"})
    return rows

def distance_one(a,b):
    a,b=a.lower(),b.lower()
    if abs(len(a)-len(b))>1: return False
    if len(a)==len(b): return sum(x!=y for x,y in zip(a,b))<=1
    if len(a)>len(b): a,b=b,a
    return any(b[:i]+b[i+1:]==a for i in range(len(b)))

def generate(profile,count,seed=42,blocked=(),near=True):
    if profile not in PROFILES or not 1<=count<=10000: raise ValueError("invalid profile/count")
    rng=random.Random(seed)
    lengths,ends=PROFILES[profile]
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
            onset=rng.choice(V1_COMMON_CHITTER if u<strong else V1_RARE_CHITTER if u<strong+0.04 else V1_SIMPLE)
            vowel=rng.choices(list(VOWELS),[5,5,3,3,2,1])[0]
            tail=rng.choice(ends) if i==n-1 else rng.choice([""]*8+["н","р","в","к"])
            coda=tuple(tail)
            syllables.append(Syllable(onset,vowel,coda))
        if check_word(syllables): continue
        w=render(syllables)
        if len(w)<3 or w in used: continue
        if near and any(distance_one(w,x) for k in range(len(w)-1,len(w)+2) for x in buckets.get(k,())): continue
        used.add(w); buckets.setdefault(len(w),set()).add(w)
        out.append({"form":w.capitalize(),"category":profile,"status":"candidate"})
        if len(out)==count: return out
    raise RuntimeError(f"Only {len(out)} forms; reduce count or relax near-match filter")

def plural(form, *, explicit_count=False, countable=None):
    if countable is None: countable=form.lower() in COUNTABLE
    if not countable: raise ValueError("countability must be established")
    return form if explicit_count else form+("зв" if form[-1].lower() in VOWELS else "эзв")

def perfective(form, *, bounded=False):
    if not bounded: raise ValueError("bounded event required")
    if registry().get(form.lower(),{}).get("pos") not in {"V","V+ADV"}: raise ValueError("verb required")
    return form+("к" if form[-1].lower() in VOWELS else "ок")

def ordinal(form):
    if registry().get(form.lower(),{}).get("pos")!="NUM" or form.lower()=="мдзэш": raise ValueError("positive simple numeral required")
    return form+"ир"

def surface(parts):
    out=""
    for p in parts:
        p=p.lower()
        if not re.fullmatch("[а-яё]+",p): raise ValueError("Cyrillic morphemes required")
        out+=p[1:] if out and out[-1]==p[0] and p[0] in VOWELS else p
    return out

def compound(a,b):
    reg=registry()
    if a.lower() not in reg or b.lower() not in reg: raise ValueError("registered roots required")
    return {"form":surface([a,"и",b]),"morphemes":[a,"и",b],"status":"semantic_review_required"}

def main():
    p=argparse.ArgumentParser()
    sub=p.add_subparsers(dest="cmd",required=True)
    g=sub.add_parser("generate");g.add_argument("profile",choices=PROFILES);g.add_argument("--count",type=int,default=20);g.add_argument("--seed",type=int,default=42);g.add_argument("--allow-near",action="store_true")
    e=sub.add_parser("export");e.add_argument("output",type=Path)
    a=p.parse_args()
    rows=catalog()
    if a.cmd=="generate":
        blocked=list(registry())+[x["form"] for x in rows]
        print(json.dumps(generate(a.profile,a.count,a.seed,blocked,not a.allow_near),ensure_ascii=False,indent=2))
    else:
        a.output.write_text(json.dumps({"catalog":rows,"registry":registry()},ensure_ascii=False,indent=2),encoding="utf-8")

if __name__=="__main__": main()
