"""Count distinct species, never the number of name strings."""
import json
from pathlib import Path


def coverage():
    groups = json.loads(Path('packages/core/reviewed.json').read_bytes())['groups']
    av,ioc = [{b['id']:b for b in json.loads(Path('tools/data/'+name+'.json').read_bytes())['species']}
              for name in ['avilist','ioc']]
    edges=json.loads(Path('tools/data/concepts-nc.json').read_bytes())
    equal=[dict(av=[av[a]],ioc=[ioc[b]]) for a,b,_ in edges]
    result = {}
    for side, filename in [('av','avilist'), ('ioc','ioc')]:
        species = json.loads(Path('tools/data/'+filename+'.json').read_bytes())['species']
        total = len(species)
        changes = {b['id'] for g in groups if not g['equal'] for b in g[side]}
        links = {g[side][0]['id']:g['ioc' if side=='av' else 'av'][0] for g in equal}
        report = dict(total=total, equal=len(links), equalPercent=round(100*len(links)/total,4),
                      changed=len(changes), unknown=total-len(links)-len(changes), languages={})
        for lang in ['en','la','zh','ja']:
            def named(b):
                return bool(b.get('zhNames' if lang=='zh' else lang))
            direct = {b['id'] for b in species if named(b)}
            fallback = {i for i,b in links.items() if named(b)} - direct
            report['languages'][lang] = dict(indexed=len(direct), fallback=len(fallback),
                missing=total-len(direct|fallback), coveredPercent=round(100*len(direct|fallback)/total,4),
                indexedWithoutScopeProof=len(direct-links.keys()-changes), indexedChanged=len(changes&direct))
        result[side]=report
    return result


if __name__=='__main__':
    print(json.dumps(coverage(),indent=2))
