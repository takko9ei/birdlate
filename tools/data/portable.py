"""Reproduce the two approved, uncompressed BirdLate offline bundles."""
import hashlib
import json
from pathlib import Path

def digest(data):
    return hashlib.sha256(data).hexdigest()

def encode(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':')).encode()

def pack(root=Path("apps/web")):
    base=json.loads((root/'meta.json').read_bytes())
    out=root/'public/data'
    catalog=[]
    for n in [6,7]:
        chunks=[]
        parts=[]
        for chunk in base["chunks"]:
            part=(out/chunk["path"]).read_bytes()
            if digest(part)!=chunk['sha'] or len(part)!=chunk['size']:
                raise ValueError('base chunk mismatch')
            if n==7 and chunk['table']=='birds' and chunk['count']<1000:
                # Combine the short final bird block with its predecessor per checklist.
                prev=chunks.pop()
                assert prev['table']=='birds' and prev['ioc']==chunk['ioc']
                part=parts.pop()[:-1]+b','+part[1:]
                sha=digest(part)
                chunk=dict(prev,last=chunk['last'],count=prev['count']+chunk['count'],
                           sha=sha,size=len(part),path='av26-'+sha[:16]+'.json')
            chunks.append(chunk)
            parts.append(part)
        meta=dict(base,version=f"dual-{n+100 if 'local' in base else n}",chunks=chunks,size=sum(map(len,parts)),
                  sha=digest(''.join(c['sha'] for c in chunks).encode()))
        desc=dict(format='BirdLate/1',client='0.15.x',dependencies=[],compression='none',
                  change='IOC 15.1 等范围补名（非商业）' if n==6 else '合并两组末尾物种块，减少读取次数。等范围补名（非商业），版内 ID 不变。',
                  package=meta)
        header=encode(desc)
        assert len(header)<65536
        file=out/(meta['version']+'.birdlate')
        with file.open('wb') as f:
            f.write(b'BLP1'+len(header).to_bytes(4,'big')+header)
            f.writelines(parts)
        catalog.append(dict(header=digest(header),bytes=file.stat().st_size,**desc))
    (out/'latest.json').write_bytes(header)
    (root/'catalog.json').write_bytes(encode(catalog)+b'\n')

if __name__=='__main__':
    pack()
