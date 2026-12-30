import hashlib,json,unicodedata,re
from pathlib import Path

def key(s):
    s=unicodedata.normalize('NFKC',s).lower()
    return re.sub(r'[\s‐‑–—-]+',' ',''.join(chr(ord(c)+96) if 'ぁ'<=c<='ゖ' else c for c in s)).strip()

PIN='757108a7510a12422092fc908ffca294fb560e6210bc4f08daa002a91d69cef7'
LOCALES=('en','la','zh-CN','ja','old')

def records(source):
    birds=source['species']
    if len(birds)!=11172 or len({b['id'] for b in birds})!=11172:
        raise ValueError('Unexpected species count or duplicate id')
    index={}
    exact={}
    for b in birds:
        if not all(b[k].strip() for k in ('en','la','family')):
            raise ValueError('Missing checklist field')
        if b['id']==27919:
            if b['la']!='Phoenicurus fuliginosus': raise ValueError('source changed')
            b.update({'zh-CN':'红尾水鸲','ja':'カワビタキ','old':'Plumbeous Redstart'})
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

def build():
    raw=Path('tools/data/avilist.json').read_bytes()
    if digest(raw)!=PIN: raise ValueError('Unreviewed input')
    birds,grams=records(json.loads(raw))
    chunks=[]
    out=Path('apps/web/public/data')
    out.mkdir(parents=True,exist_ok=True)
    for old in out.glob('*.json'):
        if old.name=='sample.json' or old.name.startswith('av26-'): old.unlink()
    for table,rows,batch in [('birds',birds,1500),('grams',grams,140)]:
        for offset in range(0,len(rows),batch):
            part=rows[offset:offset+batch]
            buf=json.dumps(part,ensure_ascii=False,separators=(',',':')).encode()
            sha=digest(buf)
            name='av26-'+sha[:16]+'.json'
            (out/name).write_bytes(buf)
            chunks.append(dict(table=table,path=name,count=len(part),size=len(buf),sha=sha))
    meta=dict(version='av26-1',schema=2,release='AviList v2026',
              sha=digest(''.join(c['sha'] for c in chunks).encode()),
              size=sum(c['size'] for c in chunks),species=len(birds),grams=len(grams),
              license='AviList Core Team 2026 CC BY 4.0 https://doi.org/10.2173/avilist.v2026 + private scenario B',
              coverage={k:sum(k in b for b in birds) for k in LOCALES[:-1]},chunks=chunks)
    Path('apps/web/meta.json').write_text(json.dumps(meta,indent=2)+'\n')

if __name__=='__main__': build()
