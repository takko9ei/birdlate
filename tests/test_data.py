import json
from pathlib import Path
from tools.data.build import key,build
def test_keys():
    for a,b in json.loads(Path('tests/fixtures/keys.json').read_text()): assert key(a)==b
def test_pack():
    build()
    meta=Path('apps/web/meta.json').read_bytes()
    build()
    assert meta==Path('apps/web/meta.json').read_bytes()
    assert json.loads(meta)['coverage']==dict(en=200,la=200,ja=1,**{'zh-CN':1})
