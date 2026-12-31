import hashlib,json,unicodedata,re
from pathlib import Path

def key(s):
    s=unicodedata.normalize('NFKC',s).lower()
    return re.sub(r'[\s‐‑–—-]+',' ',''.join(chr(ord(c)+96) if 'ぁ'<=c<='ゖ' else c for c in s)).strip()

PIN='757108a7510a12422092fc908ffca294fb560e6210bc4f08daa002a91d69cef7'
LOCALES=('en','la','zh','ja','old')

def records(source):
    birds=source['species']
    if len(birds)!=11172 or len({b['id'] for b in birds})!=11172:
        raise ValueError('Unexpected species count or duplicate id')
    # One versioned, reviewed crosswalk only. Strict mode excludes supplements.
    raw=Path("tools/data/ioc.json").read_bytes()
    if digest(raw)!=IOC_PIN: raise ValueError("Unreviewed IOC input")
    supplement=next(r for r in json.loads(raw)["species"] if r["ioc"]=="Phoenicurus_fuliginosus")
    if supplement["zhNames"][0]!="红尾水鸲" or supplement["ja"]!="カワビタキ":
        raise ValueError("Re-review IOC 15.2 supplement")
    index={}
    exact={}
    for b in birds:
        if not all(b[k].strip() for k in ('en','la','family')):
            raise ValueError('Missing checklist field')
        if b['id']==27919:
            if b['la']!='Phoenicurus fuliginosus': raise ValueError('source changed')
            b.update({'zh':supplement['zhNames'][0],'ja':supplement['ja'],'old':'Plumbeous Redstart'})
        for lang in LOCALES:
            if lang not in b: continue
            k=key(b[lang])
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
        for lang in LOCALES[:-1]:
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

def build():
    raw=Path('tools/data/avilist.json').read_bytes()
    if digest(raw)!=PIN: raise ValueError('Unreviewed input')
    birds,grams=records(json.loads(raw))
    ioc,extra=ioc_records()
    chunks=[]
    out=Path('apps/web/public/data')
    out.mkdir(parents=True,exist_ok=True)
    for old in out.glob('*.json'):
        if old.name=='sample.json' or old.name.startswith('av26-'): old.unlink()
    for table,rows,batch in [('birds',birds,1500),('grams',grams,140),('birds',ioc,1200),('grams',extra,256)]:
        field='id' if table=='birds' else 'key'
        rows.sort(key=lambda r:r[field])
        for offset in range(0,len(rows),batch):
            part=rows[offset:offset+batch]
            buf=json.dumps(part,ensure_ascii=False,separators=(',',':')).encode()
            sha=digest(buf)
            name='av26-'+sha[:16]+'.json'
            (out/name).write_bytes(buf)
            chunks.append(dict(table=table,ioc=rows is ioc or rows is extra,path=name,first=part[0][field],last=part[-1][field],count=len(part),size=len(buf),sha=sha))
    meta=dict(version='dual-2',schema=4,release='AviList v2026 + IOC 15.2',
              sha=digest(''.join(c['sha'] for c in chunks).encode()),
              size=sum(c['size'] for c in chunks),species=len(birds)+len(ioc),grams=len(grams)+len(extra),
              ioc=dict(species=len(ioc),en=len(ioc),la=len(ioc),ja=sum("ja" in b for b in ioc),zh=sum("zhNames" in b for b in ioc),both=sum("zhNames" in b and "ja" in b for b in ioc)),
              license='AviList Core Team 2026 CC BY 4.0 https://doi.org/10.2173/avilist.v2026 + IOU IOC via GBIF CC BY 4.0 https://doi.org/10.48580/d4g8 · https://creativecommons.org/licenses/by/4.0/ · species subset, indexed. AV 27919 zh/ja via IOC Phoenicurus_fuliginosus. Plumbeous Redstart: single search alias, Avibase 1850B440B1436E49',
              coverage={k:sum(k in b for b in birds) for k in LOCALES[:-1]},chunks=chunks)
    Path('apps/web/meta.json').write_text(json.dumps(meta,indent=2)+'\n')

if __name__=='__main__': build()
