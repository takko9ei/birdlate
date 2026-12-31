"""Noncommercial crosswalk. See docs/CONCEPTS15.md for attribution and edition audit."""
import csv
import hashlib
import io
import json
import re
import sys
import zipfile
from pathlib import Path

ROOT = Path("tools/data")
OUT = ROOT / "concepts-nc.json"


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


def checked(path, sha):
    require(hashlib.sha256(Path(path).read_bytes()).hexdigest() == sha, path)
    return path


def extract(bib, extended, archive):
    import openpyxl
    checked(bib, '49ed5c713aea9629a543625db6a82fa20e304f8d5b35b9a418dbea49fd2270d2')
    checked(extended, 'df031d392b766673ce8a9eb37b8e57a91baabf9576b6b2bcfd6cf9aa4902797d')
    checked(archive, 'f7d75c5319f71c160fc2a90a1a52165a582b81aeef1e5de253c78c8c3bc1389e')
    with zipfile.ZipFile(archive) as z:
        reader = csv.DictReader(io.StringIO(z.read('NameUsage.tsv').decode()), delimiter='\t', quoting=csv.QUOTE_NONE)
        ranks = {'species':'species', 'genus':'genus', 'subspecies':'subsp'}
        taxa = [r for r in reader if r['col:rank'] in ranks and r['col:status']=='accepted']
    rows = openpyxl.load_workbook(bib, read_only=True)['IOC 15.1'].values
    next(rows)
    def clean(s):
        return ' '.join(s.replace('†','').split())
    left, right = {}, {}
    def put(side, code, endpoint):
        require(re.fullmatch('avibase-[0-9A-F]{8}',code) and code not in side, code)
        side[code] = endpoint
    birds = json.loads((ROOT/'ioc.json').read_bytes())['species']
    for r,t in zip(rows,taxa,strict=True):
        require(r[2]==ranks[t['col:rank']] and clean(r[5])==clean(t['col:scientificName']),r[1])
        if r[2]=='species':
            b = birds[len(right)]
            require(r[1]==len(right)+1 and b['ioc']==t['col:ID'] and b['la']==t['col:scientificName'],r[1])
            put(right,r[0],b['id'])
    av = json.loads((ROOT/'avilist.json').read_bytes())['species']
    for r in openpyxl.load_workbook(extended, read_only=True)['AviList v2026'].values:
        if r[1]=='species':
            b = av[len(left)]
            require((r[0],r[4])==(b['id'],b['la']),r[0])
            put(left,r[19],r[0])
    require((len(taxa),len(left),len(right))==(33420,11172,11250),'edition')
    edges = [[left[k],right[k],k[8:]] for k in left if k in right]
    validate(edges)
    OUT.write_text(json.dumps(edges,separators=(',',':'))+'\n')
    print(len(edges),hashlib.sha256(OUT.read_bytes()).hexdigest())


def validate(edges):
    require(all(len(set(col))==len(edges) for col in zip(*edges,strict=True)), 'duplicate')
    pairs = {(a,b) for a,b,_ in edges}
    for g in json.loads(Path('packages/core/reviewed.json').read_bytes())['groups']:
        a,b = ({r['id'] for r in g[k]} for k in ['av','ioc'])
        if g['equal']:
            require((min(a),min(b)) in pairs,'review mismatch')
        else:
            require(not any(x in a or y in b for x,y in pairs),'split/lump conflict')


if __name__=='__main__':
    extract(*sys.argv[1:])


def attach(av, ioc):
    edges = json.loads(checked(OUT, '981ae839406240bb219216c337160b431966df8be3fe910543b7902fa0f11537').read_bytes())
    validate(edges)
    index = {b['id']:b for b in av+ioc}
    counts = dict(equal=len(edges), zh=0, ja=0, both=0)
    for a,b,code in edges:
        for src,dst in [(a,b),(b,a)]:
            peer = {k:v for k,v in index[dst].items() if k not in ('peer','local','proof')}
            index[src].update(peer=peer,proof=code)
        zh,ja = bool(index[b].get('zhNames')), bool(index[b].get('ja'))
        counts['zh'] += zh
        counts['ja'] += ja
        counts['both'] += zh and ja
    return counts
