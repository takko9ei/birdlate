import json
from pathlib import Path
import pytest
from tools.data.build import key,build,records,digest

def test_keys():
    for a,b in json.loads(Path('tests/fixtures/keys.json').read_text()):
        assert key(a)==b

def test_pack():
    build()
    meta=Path('apps/web/meta.json').read_bytes()
    build()
    assert meta==Path('apps/web/meta.json').read_bytes()
    info=json.loads(meta)
    assert info['coverage']==dict(en=11172,la=11172,ja=1,**{'zh-CN':1})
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
    assert len(birds)==len({b['id'] for b in birds})==11172
    for b in birds:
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
