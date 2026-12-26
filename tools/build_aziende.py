"""Aziende note per la ricerca del posto di lavoro → src/aziende.js. Uso: python3 tools/fetch_offices.py <cartella>; python3 tools/build_aziende.py <cartella>"""
import json,re,sys,unicodedata
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent)); from aziende_nomi import G,L
d=json.load(open(Path(sys.argv[1])/'offices.json'))
norm=lambda s:re.sub(r'[^a-z0-9]+',' ',unicodedata.normalize('NFKD',s.lower()).encode('ascii','ignore').decode()).strip()
OK=set("hq headquarters head office offices nyc ny new york london uk italia italy milano milan spa srl sa sas gmbh ag se bv nv nl deutschland germany france paris barcelona spain espana berlin amsterdam amstelveen nederland netherlands inc llc llp ltd limited group groupe plc usa us europe european emea corp corporation co company sede centrale siege social main global bank international holding kg ab gruppo s p a sl s l de del la the of and kgaa filial uk&i".split())
ALIAS={"Citi":"Citigroup","Goldman":None}
SKIPK={"bt","ey","ns","sky","block","free","action","arm","alan","bird","wise","orange","ing","ara","reply","seat","visa","meta","apple","compass","nielsen","kiwi","ramp","coach","chime","tier"}
KEEP_EXACT={"ing","meta","apple","visa","tier","sky","wise","seat","reply"}  # solo corrispondenza esatta
ALIAS={'barcellona':{'Puig':'antonio puig'}}   # nome nei dati diverso da quello noto
FIX={'barcellona':{'Puig':[41.35545,2.1248,"Plaça d'Europa 46-48, L'Hospitalet de Llobregat"]}}   # indirizzo indicato da Andrea (Google Maps), punto stimato dai civici vicini
out={}
for c,v in d.items():
    names=list(dict.fromkeys(L[c].split('|')+G.split('|')))
    ofs=[(norm(o['n']),o) for o in v if o['n'] and o['st'] and o['op']!='permanently_closed' and o['cf']>=0.3]
    res, seen = [], set()
    for nm in names:
        k=ALIAS.get(c,{}).get(nm) or norm(nm)
        if len(k)<2 or k in seen: continue
        hits=[]
        for n,o in ofs:
            if n==k: hits.append(o); continue
            if k in SKIPK or k in KEEP_EXACT: continue
            if n.startswith(k+' ') or n.endswith(' '+k):
                rest=(n[len(k):] if n.startswith(k) else n[:-len(k)]).split()
                if all(t in OK for t in rest): hits.append(o)
        if hits:
            hits.sort(key=lambda o:(-o['ns'],-o['cf']))
            o=hits[0]; seen.add(k)
            st=o['st'].strip(); st=st.title() if st.isupper() else st
            res.append([nm,round(o['y'],5),round(o['x'],5),st])
            if nm in FIX.get(c,{}): res[-1]=[nm]+FIX[c][nm]
    out[c]=res; print(c,len(res))
js="// Generato da tools/build_aziende.py: aziende note trovate negli uffici di OpenStreetMap (via Overture Maps), solo con la ricerca. Posizione da verificare.\nvar AZIENDE = "+json.dumps(out,ensure_ascii=False,separators=(",",":"))+";\nif (typeof module !== \"undefined\") module.exports = { AZIENDE: AZIENDE };\n"
(Path(__file__).resolve().parent.parent/"src"/"aziende.js").write_text(js,encoding="utf-8")
print(round(len(js)/1024),"KB")
