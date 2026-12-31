"""Replay local edition checks. Never infer concept equivalence from spelling."""
import hashlib
import json
import sys
from pathlib import Path
from openpyxl import load_workbook

def checked(path, sha):
    if hashlib.sha256(Path(path).read_bytes()).hexdigest()!=sha:
        raise ValueError("Unreviewed workbook")
    return load_workbook(path,read_only=True)

def clean(name):
    return ' '.join(name.replace('†','').split())

def main(master_path,bib_path,comparison_path):
    master=checked(master_path,'cbe406f71656323fafc6e30114385337c8c1cba54223b35fc668b3827bf28324')
    bib=checked(bib_path,'49ed5c713aea9629a543625db6a82fa20e304f8d5b35b9a418dbea49fd2270d2')
    comparison=checked(comparison_path,'1637a5b4948bec487ebc586924ecb4426811f0b645c9dfa73c17037d3b7147d3')
    assert 'v2025' in next(comparison.worksheets[0].values)[4]
    archive=json.loads(Path('tools/data/ioc.json').read_bytes())['species']
    names=[clean(r['la']) for r in archive]
    current=[]
    for row in master['Master'].values:
        if row[5]:
            genus=row[5]
        if row[6] and row[10] and row[5]!='Genus':
            current.append(clean(genus+' '+row[6]))
    previous=[(clean(r[5]),r[0]) for r in bib['IOC 15.1'].values if r[2]=='species']
    assert len(set(names))==len(names)==11250 and len(set(current))==len(current)==11227
    assert names==[r[0] for r in previous] and all(r[1].startswith('avibase-') for r in previous)
    print("GBIF vs IOC 15.1 matching names in sequence",len(names))
    print("GBIF only, Master 15.2 only",len(set(names)-set(current)),len(set(current)-set(names)))
    reviewed=json.loads(Path('packages/core/reviewed.json').read_bytes())['groups']
    equal=[r for r in reviewed if r['equal']]
    for group in equal:
        name=group['ioc'][0]['la']
        assert name in current and dict(previous)[name]=='avibase-'+group['evidence'].split()[1]
    print("Reviewed pairs retaining same identifier in IOC 15.1",len(equal))

if __name__=='__main__':
    main(*sys.argv[1:])
