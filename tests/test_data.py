import json
from pathlib import Path
import pytest
from tools.data.build import key,build,records,digest,bucket

def test_keys():
    for a,b in json.loads(Path('tests/fixtures/keys.json').read_text()):
        assert key(a)==b

def test_pack():
    build()
    meta=Path('apps/web/meta.json').read_bytes()
    build()
    assert meta==Path('apps/web/meta.json').read_bytes()
    info=json.loads(meta)
    assert info['coverage']==dict(en=11172,la=11172,ja=0,**{'zh':0})
    grams={}
    birds=[]
    for c in info['chunks']:
        raw=(Path('apps/web/public/data')/c['path']).read_bytes()
        assert len(raw)==c['size'] and digest(raw)==c['sha']
        rows=json.loads(raw)
        assert len(rows)==c['count']
        if c['table']=='birds': birds.extend(rows)
        else: grams.update({r['key']:r for r in rows})
    assert len(grams)==info['grams']
    assert len(birds)==len({b['id'] for b in birds})==22422
    assert info["ioc"]==dict(species=11250,en=11250,la=11250,ja=10704,zh=11208,both=10704)
    for b in birds:
        if 'ioc' in b:
            for name in [b['en'],b['la'],*b.get('zhNames',[])]+([b['ja']] if 'ja' in b else []):
                k=key(name)
                token='='+k[:2]
                assert b['id'] in grams[bucket(token)]['entries'][token]['words'][k]
            continue
        for lang in ('en','la'):
            k=key(b[lang])
            assert b['id'] in grams['='+k[:2]]['words'][k]

def test_duplicate_rejected():
    data=json.loads(Path('tools/data/avilist.json').read_text())
    data['species'][-1]['id']=data['species'][0]['id']
    with pytest.raises(ValueError,match='duplicate'): records(data)

def test_non_species_excluded():
    data=json.loads(Path('tools/data/avilist.json').read_text())
    assert len(data['species'])==data['ranks']['species']==11172
    assert data['ranks']['subspecies']==19852
    assert 1 not in {b['id'] for b in data['species']}

def test_ioc_language_and_scope():
    data=json.loads(Path('tools/data/ioc.json').read_text())
    birds={b['ioc']:b for b in data['species']}
    assert len(birds)==11250
    assert sum(len(b.get('zhNames',[])) for b in birds.values())==21590
    for uid,zh,ja in [('Tarsiger_cyanurus','红胁蓝尾鸲','ルリビタキ'),
                      ('Phoenicurus_fuliginosus','红尾水鸲','カワビタキ')]:
        assert zh in birds[uid]['zhNames'] and birds[uid]['ja']==ja
    assert birds['Apus_affinis']['id']!=birds['Apus_nipalensis']['id']
    av=json.loads(Path('tools/data/avilist.json').read_text())['species']
    assert [b['id'] for b in av if b['la'] in ('Apus affinis','Apus nipalensis')]==[6004]

def test_dual_2_routes_and_identity():
    current=json.loads(Path("apps/web/meta.json").read_text())
    old=json.loads(Path("packages/storage/legacy.json").read_text())
    assert (old['version'],current['version'])==('dual-1','dual-6')
    assert current['sha']!=old['sha']
    assert 'CC BY-NC 4.0' in current['license']
    assert 'IOC 15.1' in current['release']
    for field in ['ioc','species']:
        assert current[field]==old[field]
    assert current['sha']==digest(''.join(c['sha'] for c in current['chunks']).encode())
    ends={}
    for chunk in current['chunks']:
        group=(chunk['table'],chunk['ioc'])
        if group in ends: assert ends[group]<chunk['first']
        ends[group]=chunk['last']
        rows=json.loads((Path('apps/web/public/data')/chunk['path']).read_bytes())
        keys=[row['id'] if 'id' in row else row['key'] for row in rows]
        assert keys==sorted(set(keys))
        assert keys[0]==chunk['first'] and keys[-1]==chunk['last']
        for k in keys:
            assert (k>=100000 if isinstance(k,int) else k.startswith("ioc:"))==chunk["ioc"]

def test_portable_reproducible_and_equivalent():
    from tools.data.portable import pack
    base=Path('apps/web')
    if not (base/'public/data/latest.json').exists():
        build()
    pack()
    files=[base/'public/data'/f'dual-{n}.birdlate' for n in [6,7]]
    hashes=[digest(f.read_bytes()) for f in files]
    pack()
    assert hashes==[digest(f.read_bytes()) for f in files]
    original=None
    for f,item in zip(files,json.loads((base/'catalog.json').read_bytes())):
        data=f.read_bytes()
        assert data[:4]==b'BLP1' and len(data)==item['bytes']<24*1024**2
        pos=8+int.from_bytes(data[4:8],'big')
        assert digest(data[8:pos])==item['header']
        head=json.loads(data[8:pos])
        assert head=={k:v for k,v in item.items() if k not in ['header','bytes']}
        assert head['dependencies']==[] and head['compression']=='none'
        rows=[]
        for c in head['package']['chunks']:
            part=data[pos:pos+c['size']]
            assert digest(part)==c['sha']
            group=json.loads(part)
            assert len(group)==c['count']
            rows.extend(group)
            pos+=len(part)
        assert len(data)==pos and len(rows)==22422+head['package']['grams']
        if original is not None:
            assert original==rows
        original=rows
    assert json.loads((base/'public/data/latest.json').read_bytes())==head
