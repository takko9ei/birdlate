"""Replay the small, explicitly reviewed scope ledger. Never join on spelling."""
import csv
import hashlib
import io
import json
import sys
from pathlib import Path
from zipfile import ZipFile

ROOT = Path('tools/data')
OUTPUT = Path('packages/core/reviewed.json')
# Record number, event, AviList species IDs, IOC accepted usage IDs, decision anchors.
DECISIONS = [
    (8, '2026-051', [6004], ['Apus_affinis', 'Apus_nipalensis'], 'Apus nipalensis'),
    (9, '2026-020, 2025-0293', [6482], ['Ocreatus_underwoodii', 'Ocreatus_peruanus', 'Ocreatus_addae'], 'Ocreatus peruanus and O. addae'),
    (7, '2026-067', [4133, 4134], ['Tringa_semipalmata'], 'Tringa inornata'),
]
# Both checklists placed on the same Avibase concept AND version, individually checked.
EQUAL = [(27919,'Phoenicurus_fuliginosus','1850B440B1436E49','wr9',1),
         (27897,'Tarsiger_cyanurus','E54B8DEE06ACE380','bt9',1),
         (545,'Anas_platyrhynchos','85625D75','85625D75',1),
         (5334,'Egretta_garzetta','F2858F9F','F2858F9F',1),
         (9248,'Alcedo_atthis','9505E03D','9505E03D',1),
         (29783,'Passer_montanus','C22FBF8D','C22FBF8D',2)]
WRENS = ['Troglodytes_'+s for s in 'aedon musculus beani martinicensis mesoleucus musicus grenadensis'.split()]
RANGES = {'Apus_affinis':'AF, OR (Africa, sw Asia and India)', 'Apus_nipalensis':'OR (also s Japan)',
          'Chaetura_andrei':'SA (e Venezuela)', 'Chaetura_meridionalis':'SA (s Brazil to e Bolivia, Paraguay and n Argentina)'}

def require(condition, message):
    if not condition:
        raise ValueError(message)

def build():
    av={r['id']:r for r in json.loads((ROOT/'avilist.json').read_bytes())['species']}
    ioc={r['ioc']:r for r in json.loads((ROOT/'ioc.json').read_bytes())['species']}
    groups=[]
    seen=set()
    def add(a,b,evidence,url,equal=False):
        left=[av[i] for i in a]
        right=[ioc[i] for i in b]
        require(equal == (len(a)==len(b)==1) and min(len(a),len(b))==1,'bad cardinality')
        require(len({r['family'] for r in left+right})==1,'unexpected family')
        for endpoint in a+b:
            require(endpoint not in seen,'duplicate endpoint')
            seen.add(endpoint)
        groups.append(dict(av=left,ioc=right,evidence=evidence,url=url,equal=equal,complete=True))
    for sort,event,a,b,_ in DECISIONS:
        add(a,b,f'AviList v2026 · Decision summaries #{sort} · {event} + IOC 15.2 NameUsage.tsv','https://doi.org/10.2173/avilist.v2026')
    for a,b,code,_,version in EQUAL:
        add([a],[b],f'Avibase {code[:8]} v{version} · AVILIST2026 / IOC15_02',
            'https://avibase.bsc-eoc.org/species.jsp?avibaseid='+code,True)
    return dict(groups=groups,history=[dict(query='house wren',title='2024 年 House Wren 拆分',source='Cornell Lab · Northern House Wren · Cool Facts',url='https://www.allaboutbirds.org/guide/Northern_House_Wren/overview',records=[ioc[k] for k in WRENS])],ranges=RANGES)

def audit(directory):
    import openpyxl
    for filename,name in [('a.xlsx','avilist'),('ioc04.zip','ioc')]:
        require(hashlib.sha256((directory/filename).read_bytes()).hexdigest()==json.loads((ROOT/(name+'.json')).read_bytes())['sha256'],'source drift')
    w=openpyxl.load_workbook(directory/'a.xlsx',read_only=True)
    decisions={r[0]:r for r in w['Decision summaries'].values}
    wanted={n for _,_,ids,_,_ in DECISIONS for n in ids}|{a for a,*_ in EQUAL}
    rows={r[0]:r for r in w.worksheets[0].values if r[0] in wanted}
    with ZipFile(directory/'ioc04.zip') as z:
        names={r[0]:r for r in csv.reader(io.StringIO(z.read('NameUsage.tsv').decode()),delimiter='\t')}
        ranges=list(csv.reader(io.StringIO(z.read('Distribution.tsv').decode()),delimiter='\t'))
    for k,v in RANGES.items():
        require([k,v,''] in ranges,k)
    for sort,event,a,b,anchor in DECISIONS:
        d=decisions[sort]
        require(d[1]==a[0] and d[4]==event and d[3]==('lump' if len(a)==1 else 'split') and anchor in d[5].replace('\xa0',' '),event)
    for sub in ('inornata','semipalmata'):
        require(names['Tringa_semipalmata_'+sub][1]=='Tringa_semipalmata',sub)
    for g in build()['groups']:
        for r in g['av']:
            require(rows[r['id']][4]==r['la'],r['la'])
        for r in g['ioc']:
            require(names[r['ioc']][3:6]==['accepted','species',r['la']],r['ioc'])
    for a,b,code,file,version in EQUAL:
        require(rows[a][-1]=='avibase-'+code[:8],b)
        html=(directory/file).read_text()
        for edition in ('AVILIST2026','IOC15_02'):
            require(f"loadTree('{code[:8]}', {version}, '{edition}')" in html,edition)
    for case in json.loads(Path('tests/fixtures/external.json').read_bytes()):
        raw=(directory/case['file']).read_bytes()
        require(hashlib.sha256(raw).hexdigest()==case['sha'],case['id']+' page drift, review before reuse')
        require(case['en'] in raw.decode() and case['la'] in raw.decode(),case['id'])
    require('split Willet into two species—Saltmarsh Willet and Prairie Willet' in (directory/'wil9').read_text(),'W01')
    page=(directory/'house9').read_text().replace('\xad','')
    for term in ('In 2024, ornithologists split the House Wren','Northern House Wren','Southern House Wren','Cozumel','Kalinago','St. Lucia','St. Vincent','Grenada'):
        require(term in page,term)

if __name__=='__main__':
    if sys.argv[1:] == ['--check']:
        require(json.loads(OUTPUT.read_bytes()) == build(), 'scope ledger drift')
    else:
        if len(sys.argv)>1:
            audit(Path(sys.argv[1]))
        OUTPUT.write_text(json.dumps(build(),ensure_ascii=False,indent=2)+'\n')
