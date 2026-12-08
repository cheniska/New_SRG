"""G32.4 naming and morphology tools. Candidate generation, not canon."""
import argparse
import json
import re
from pathlib import Path
from naming_core_g32 import distance_one, generate_with_profile
from phonotactics import Syllable, check_word, render, V1_COMMON_CHITTER, V1_RARE_CHITTER, V1_SIMPLE, ONSETS, CODAS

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

def generate(profile,count,seed=42,blocked=(),near=True):
    return generate_with_profile(profile,count,seed,blocked,near,
        profiles=PROFILES,vowels=VOWELS,vowel_weights=[5,5,3,3,2,1],
        onset_groups=(V1_COMMON_CHITTER,V1_RARE_CHITTER,V1_SIMPLE),
        syllable_factory=Syllable,check=check_word,render_word=render,
        medial_codas=[""]*8+["н","р","в","к"])

def validate_name(form, category=None):
    """Graphical/structural check, not an acoustic or semantic verdict."""
    w=form.strip().lower()
    if not re.fullmatch("[а-яё]+",w):
        return {"form":form,"status":"invalid_spelling","ordinary_structure":False}
    reg=registry()
    known=w in reg or any(row["form"].lower()==w for row in catalog())
    onsets=tuple(dict.fromkeys(o for group in ONSETS.values() for o in group))
    def search(rest,syllables):
        if not rest: return syllables if not check_word(syllables) else None
        if len(syllables)==3: return None
        for onset in onsets:
            prefix="".join(onset)
            if not rest.startswith(prefix): continue
            k=len(prefix)
            if k>=len(rest) or rest[k] not in VOWELS: continue
            for coda in CODAS:
                part=prefix+rest[k]+"".join(coda)
                if rest.startswith(part):
                    seq=syllables+[Syllable(onset,rest[k],coda)]
                    if not check_word(seq):
                        result=search(rest[len(part):],seq)
                        if result is not None: return result
        return None
    parsed=search(w,[])
    status=("registered_exception" if w in EXCEPTIONS else "existing_form" if known else
            "candidate" if parsed else "review_required")
    return {"form":form,"status":status,"ordinary_structure":parsed is not None,
            "category":category,"syllables":len(parsed) if parsed else None}

def plural(form, *, explicit_count=False, countable=None):
    if not form or registry().get(form.lower(),{}).get('pos') not in {'N','N+ADV'}: raise ValueError('registered noun required')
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
    v=sub.add_parser("validate");v.add_argument("form")
    a=p.parse_args()
    rows=catalog()
    if a.cmd=="generate":
        blocked=list(registry())+[x["form"] for x in rows]
        print(json.dumps(generate(a.profile,a.count,a.seed,blocked,not a.allow_near),ensure_ascii=False,indent=2))
    elif a.cmd=="validate":
        print(json.dumps(validate_name(a.form),ensure_ascii=False,indent=2))
    else:
        a.output.write_text(json.dumps({"catalog":rows,"registry":registry()},ensure_ascii=False,indent=2),encoding="utf-8")

if __name__=="__main__": main()
