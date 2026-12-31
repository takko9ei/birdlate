"""Rebuild the public ID-only bridge from CC BY 4.0 AviList Extended."""
import hashlib
import json
from pathlib import Path
import sys
import openpyxl

SHA = 'df031d392b766673ce8a9eb37b8e57a91baabf9576b6b2bcfd6cf9aa4902797d'
source = Path(sys.argv[1])
if hashlib.sha256(source.read_bytes()).hexdigest() != SHA:
    raise ValueError('Unapproved Extended edition')
species = {b['id']: b['la'] for b in json.loads(Path('tools/data/avilist.json').read_bytes())['species']}
rows = {}
for r in openpyxl.load_workbook(source, read_only=True).worksheets[0].values:
    if r[1] == 'species' and r[8] and r[17] and r[19]:
        if species.get(r[0]) != r[4] or r[17] in rows:
            raise ValueError('Inconsistent species or code')
        rows[r[17]] = (r[0], r[19])
if len(rows) != 11144 or any(len(set(col)) != len(rows) for col in zip(*rows.values())):
    raise ValueError('Non-unique bridge')
Path('packages/storage/bridge.json').write_text(json.dumps(rows, separators=(',', ':'))+'\n')
