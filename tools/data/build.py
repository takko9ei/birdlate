import hashlib,json,unicodedata,re
from pathlib import Path

def key(s):
    s=unicodedata.normalize('NFKC',s).lower()
    return re.sub(r'[\s‐‑–—-]+',' ',''.join(chr(ord(c)+96) if 'ぁ'<=c<='ゖ' else c for c in s)).strip()

def build():
    source=json.loads(Path('tools/data/sample.json').read_text())
    birds=source['species']
    if len(set(b['id'] for b in birds))!=200 or len(birds)!=200: raise ValueError('sample count')
    index={}
    for b in birds:
        if b['id']==27919:
            if b['la']!='Phoenicurus fuliginosus': raise ValueError('source changed')
            b.update({'zh-CN':'红尾水鸲','ja':'カワビタキ','old':'Plumbeous Redstart'})
        for lang in ('en','la','zh-CN','ja','old'):
            if lang not in b: continue
            k=key(b[lang])
            for i in range(len(k)):
                for n in (1,2):
                    index.setdefault(k[i:i+n],set()).add(b['id'])
    pack=dict(birds=birds,grams=[dict(key=k,ids=sorted(v)) for k,v in sorted(index.items())])
    out=Path('apps/web/public/data')
    out.mkdir(parents=True,exist_ok=True)
    buf=json.dumps(pack,ensure_ascii=False,separators=(',',':')).encode()
    sha=hashlib.sha256(buf).hexdigest()
    (out/'sample.json').write_bytes(buf)
    meta=dict(version='sample-1',schema=1,sha=sha, size=len(buf),license='AviList Core Team 2026 CC BY 4.0 + private scenario B',coverage={k:sum(k in b for b in birds) for k in ('en','la','zh-CN','ja')})
    Path('apps/web/meta.json').write_text(json.dumps(meta,indent=2))
if __name__=='__main__': build()
