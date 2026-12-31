import hashlib,json,unicodedata,re
from pathlib import Path

def key(s):
    s=unicodedata.normalize('NFKC',s).lower()
    return re.sub(r'[\s‐‑–—-]+',' ',''.join(chr(ord(c)+96) if 'ぁ'<=c<='ゖ' else c for c in s)).strip()

PIN='757108a7510a12422092fc908ffca294fb560e6210bc4f08daa002a91d69cef7'
LOCALES=('en','la','zh','ja')

def records(source,local=None):
    birds=source['species']
    if len(birds)!=11172 or len({b['id'] for b in birds})!=11172:
        raise ValueError('Unexpected species count or duplicate id')
    index={}
    exact={}
    for b in birds:
        if not all(b[k].strip() for k in ('en','la','family')):
            raise ValueError('Missing checklist field')
        if local and b["id"] in local: b["local"]=local[b["id"]]
        for lang in LOCALES:
            name=b.get(lang) or b.get("local",{}).get(lang)
            if not name: continue
            k=key(name)
            exact.setdefault('='+k[:2],{}).setdefault(k,[]).append(b['id'])
            for i in range(len(k)):
                for n in (1,2):
                    index.setdefault(lang+':'+k[i:i+n],set()).add(b['id'])
    grams=[dict(key=k,ids=sorted(v)) for k,v in sorted(index.items())]
    grams.extend(dict(key=k,words=v) for k,v in sorted(exact.items()))
    return birds,grams

def digest(buf):
    return hashlib.sha256(buf).hexdigest()

IOC_PIN='9ca9a207126fa13a1ec1980f45b4427aff4cf79cb2d2215c5438c351538045ad'

def bucket(token):
    n=0
    for ch in token:
        n=(n*31+ord(ch))%4096
    return 'ioc:'+str(n)

def ioc_records():
    raw=Path("tools/data/ioc.json").read_bytes()
    if digest(raw)!=IOC_PIN: raise ValueError("Unreviewed IOC input")
    birds=json.loads(raw)["species"]
    buckets={}
    def entry(k):
        return buckets.setdefault(bucket(k),{}).setdefault(k,{})
    for b in birds:
        for lang in LOCALES:
            names=b.get("zhNames",[]) if lang=="zh" else [b[lang]] if lang in b else []
            for name in names:
                k=key(name)
                entry("="+k[:2]).setdefault("words",{}).setdefault(k,[]).append(b["id"])
                if lang=="zh" and "〔" in name:
                    # Components are conflict checks only; never promote them to formal names.
                    for part in re.split(r"[〔〕，、]",name):
                        alias=key(part)
                        if alias: entry("="+alias[:2]).setdefault("words",{}).setdefault(alias,[]).append(b["id"])
                for i in range(len(k)):
                    for length in (1,2):
                        ids=entry(lang+":"+k[i:i+length]).setdefault("ids",[])
                        if not ids or ids[-1]!=b["id"]: ids.append(b["id"])
    return birds,[dict(key=k,entries=v) for k,v in sorted(buckets.items())]

def build(local=None):
    raw=Path('tools/data/avilist.json').read_bytes()
    if digest(raw)!=PIN: raise ValueError('Unreviewed input')
    birds,grams=records(json.loads(raw),local)
    ioc,extra=ioc_records()
    if __package__:
        from .concepts import attach
    else:
        from concepts import attach
    supplements=attach(birds,ioc)
    chunks=[]
    out=Path('apps/web/public/data')
    out.mkdir(parents=True,exist_ok=True)
    for obsolete in ('dual-2.birdlate','dual-3.birdlate','dual-4.birdlate','dual-5.birdlate'):
        (out/obsolete).unlink(missing_ok=True)
    for old in out.glob('*.json'):
        if old.name=='sample.json' or old.name.startswith('av26-'): old.unlink()
    for table,rows,batch in [('birds',birds,1500),('grams',grams,512 if local else 140),('birds',ioc,1200),('grams',extra,256)]:
        field='id' if table=='birds' else 'key'
        rows.sort(key=lambda r:r[field])
        for offset in range(0,len(rows),batch):
            part=rows[offset:offset+batch]
            buf=json.dumps(part,ensure_ascii=False,separators=(',',':')).encode()
            sha=digest(buf)
            name='av26-'+sha[:16]+'.json'
            (out/name).write_bytes(buf)
            chunks.append(dict(table=table,ioc=rows is ioc or rows is extra,path=name,first=part[0][field],last=part[-1][field],count=len(part),size=len(buf),sha=sha))
    meta=dict(version='dual-6',schema=4,supplements=supplements,release='AviList v2026 + IOC 15.1 via GBIF',
              sha=digest(''.join(c['sha'] for c in chunks).encode()),
              size=sum(c['size'] for c in chunks),species=len(birds)+len(ioc),grams=len(grams)+len(extra),
              ioc=dict(species=len(ioc),en=len(ioc),la=len(ioc),ja=sum("ja" in b for b in ioc),zh=sum("zhNames" in b for b in ioc),both=sum("zhNames" in b and "ja" in b for b in ioc)),
              license='AviList Core Team 2026 CC BY 4.0 https://doi.org/10.2173/avilist.v2026 + IOU IOC via GBIF CC BY 4.0 https://doi.org/10.48580/d4g8 · https://creativecommons.org/licenses/by/4.0/ · species subset, indexed · Concept links © 2025 Denis Lepage, Avibase Bibliographic Data 2025 v1 https://avibase.bsc-eoc.org/avibase_data_bibliographic_2025_v1.jsp · CC BY-NC 4.0 https://creativecommons.org/licenses/by-nc/4.0/ · noncommercial use only',
              coverage={k:sum(k in b for b in birds) for k in LOCALES},chunks=chunks)
    if local:
        meta.update(version="dual-106",local={l:sum(l in row for row in local.values()) for l in ("zh","ja")})
        meta["license"]+=" + eBird 27 Oct 2026 Sparse / local only"
    Path('apps/web/meta.json').write_text(json.dumps(meta,indent=2)+'\n')

if __name__=='__main__': build()
