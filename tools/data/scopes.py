"""Derive non-equivalent links from pinned checklist partitions, never spelling."""
import json
import re
import sys
from collections import Counter
from pathlib import Path

if __package__:
    from .concepts import checked, require
else:
    from concepts import checked, require

OUT = Path("packages/core/scopes16.json")
ROOT = Path("tools/data")


def members(rows, species):
    seen, nodes = set(), {}
    parent = None
    it = iter(species)
    for rank, name, code, row, origin in rows:
        if rank not in ("species", "subspecies", "subsp"):
            parent = None
            continue
        require(re.fullmatch("avibase-[0-9A-F]{8}", code) and code not in seen, code)
        seen.add(code)
        if rank == "species":
            b = next(it)
            require(name == b["la"] and row == b["id"], name)
            parent = dict(bird=b, code=code[8:], units=[], row=origin)
            nodes[code] = parent
        else:
            require(parent and row == parent["bird"]["id"], name)
            parent["units"].append(code[8:])
    require(next(it, None) is None and len(seen) == 31024, "rank coverage")
    for n in nodes.values():
        if not n["units"]:
            n["units"].append(n["code"])
    return nodes


def extract(bib, extended, archive):
    import openpyxl
    import csv
    import io
    from zipfile import ZipFile
    checked(bib, '49ed5c713aea9629a543625db6a82fa20e304f8d5b35b9a418dbea49fd2270d2')
    checked(extended, 'df031d392b766673ce8a9eb37b8e57a91baabf9576b6b2bcfd6cf9aa4902797d')
    checked(archive, 'f7d75c5319f71c160fc2a90a1a52165a582b81aeef1e5de253c78c8c3bc1389e')
    with ZipFile(archive) as z:
        rows = csv.DictReader(io.StringIO(z.read('NameUsage.tsv').decode()), delimiter='\t', quoting=csv.QUOTE_NONE)
        ranks = {'species':'species', 'genus':'genus', 'subspecies':'subsp'}
        taxa = [t for t in rows if t['col:rank'] in ranks and t['col:status']=='accepted']
    def ioc():
        sheet = openpyxl.load_workbook(bib,read_only=True)['IOC 15.1'].values
        next(sheet)
        number = 0
        for r,t in zip(sheet,taxa,strict=True):
            name=t['col:scientificName']
            require(r[2]==ranks[t['col:rank']] and ' '.join(name.replace('†','').split())==r[5],name)
            if r[2]=='species':
                number+=1
                require(r[1]==number,name)
                uid=t['col:ID']
                row=100000+int(t['col:ordinal'])
            elif r[2]=='subsp':
                require(t['col:parentID']==uid,name)
            else:
                continue
            yield r[2],name,r[0],row,r[1]
    def av():
        parent=None
        for r in openpyxl.load_workbook(extended,read_only=True)['AviList v2026'].values:
            if r[1]=='species':
                parent=r
            elif r[1]=='subspecies':
                require(parent and r[4].startswith(parent[4]+' '),r[0])
            else:
                parent=None
                continue
            yield r[1],r[4],r[19],parent[0],r[0]
    sides=[members(data,json.loads((ROOT/name).read_bytes())['species'])
           for data,name in [(av(),'avilist.json'),(ioc(),'ioc.json')]]
    a,b=sides
    equal=set(a)&set(b)
    require([[a[k]['bird']['id'],b[k]['bird']['id'],k[8:]] for k in a if k in equal]
            == json.loads((ROOT/'concepts-nc.json').read_bytes()),'species bridge drift')
    return [[n for k,n in side.items() if k not in equal] for side in sides]


def classify(left,right,owners_left,owners_right):
    shared=left & right
    require(shared,'no evidence')
    # Proof of a difference requires a witness placed in another species.
    outside_left=bool((right-left) & owners_left)
    outside_right=bool((left-right) & owners_right)
    if left < right and outside_left:
        return 'narrower'
    if right < left and outside_right:
        return 'broader'
    if outside_left and outside_right:
        return 'overlap'
    return 'unknown'


def relate(sides):
    owners=[]
    for side in sides:
        own={}
        for n in side:
            for u in n['units']:
                require(u not in own,u)
                own[u]=n['bird']['id']
        owners.append(own)
    result=[]
    for i,side in enumerate(sides):
        other={n['bird']['id']:set(n['units']) for n in sides[1-i]}
        for n in side:
            s=set(n['units'])
            hits=sorted({owners[1-i][u] for u in s if u in owners[1-i]})
            edges=[dict(id=k,scope=classify(s,other[k],owners[i].keys(),owners[1-i].keys()),
                        shared=sorted(s & other[k])) for k in hits]
            result.append(dict(**n,links=edges,covered=s<=owners[1-i].keys()))
    return result


def validate(nodes):
    av,ioc=([n for n in nodes if bool(n['bird'].get('ioc'))==flag] for flag in [False,True])
    require(len(av)==213 and len(ioc)==291,'denominator')
    require(nodes==relate(
        [[{k:v for k,v in n.items() if k not in ('links','covered')} for n in side]
         for side in (av,ioc)]),'invalid links')
    ids={n['bird']['id']:n for n in nodes}
    require(len(ids)==504,'duplicate')
    for g in json.loads(Path('packages/core/reviewed.json').read_bytes())['groups']:
        if g['equal']:
            continue
        for l,r in [('ioc','av'),('av','ioc')]:
            for b in g[l]:
                n=ids[b['id']]
                require(n['covered'] and {x['id'] for x in n['links']}=={t['id'] for t in g[r]},'decision conflict')
                require(all(x['scope']==('broader' if len(g[r])>1 else 'narrower') for x in n['links']),'direction')
    print(Counter(l['scope'] for n in av for l in n['links']))
    for side in [av,ioc]:
        print(Counter('none' if not n['links'] else 'partial' if not n['covered'] else
                      '+'.join(sorted(set(x['scope'] for x in n['links']))) for n in side))


if __name__=='__main__':
    if sys.argv[1:]==['--check']:
        checked(OUT, '09c131b0518d803cc5b76d863330644a551cd04e92218dc3e14a2ee3642a9e5d')
        validate(json.loads(OUT.read_bytes()))
    else:
        nodes=relate(extract(*sys.argv[1:]))
        validate(nodes)
        OUT.write_text('[\n'+',\n'.join(json.dumps(n,ensure_ascii=False,separators=(',',':')) for n in nodes)+'\n]\n')
