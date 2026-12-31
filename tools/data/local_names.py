"""Opt-in private build. No network access or writes to the public project."""
import argparse
import json
import os
import re
from pathlib import Path
import shutil
import subprocess
import tempfile

from openpyxl import load_workbook
from build import build, digest
from portable import pack

EXT = 'df031d392b766673ce8a9eb37b8e57a91baabf9576b6b2bcfd6cf9aa4902797d'
MATRIX = '989a1c4e9524c6b0fb3b8a69f99bad98f80706cd183e934bc620c6dd24e70e62'


def bridge(ext, sparse, species):
    eligible = {}
    for row in ext:
        if row[1] == 'species' and row[8] and row[17] and row[19]:
            if species.get(row[0]) != row[4] or row[17] in eligible:
                raise ValueError('Extended version or identifier mismatch')
            eligible[row[17]] = (row[0], row[19])
    names = {}
    seen = set()
    for row in sparse:
        if row[1] != 'species' or row[2] not in eligible:
            continue
        code, concept = row[2:4]
        if code in seen:
            raise ValueError('Duplicate species code')
        seen.add(code)
        ident, expected = eligible[code]
        if expected != concept:
            continue
        values = {k: row[i] for k, i in [('zh', 28), ('ja', 73)] if row[i]}
        # Quarantine script outliers for human review, never translate them.
        if "ja" in values and not re.search("[ァ-ヿぁ-ゖ一-鿿]", values["ja"]):
            del values["ja"]
        if "zh" in values and not re.search("[一-鿿]", values["zh"]):
            del values["zh"]
        if values:
            names[ident] = dict(code=code, concept=concept, **values)
    return names


def main():
    args = argparse.ArgumentParser()
    args.add_argument('--accept-local-terms', action='store_true', required=True)
    args.add_argument('extended', type=Path)
    args.add_argument('matrix', type=Path)
    args.add_argument('output', type=Path)
    a = args.parse_args()
    root = Path.cwd()
    dest = a.output.resolve()
    if dest.is_relative_to(root) or dest.exists():
        args.error('Choose a new private directory outside the repository')
    for path, sha in ((a.extended, EXT), (a.matrix, MATRIX)):
        if digest(path.read_bytes()) != sha:
            args.error('Unexpected source digest')
    ext = load_workbook(a.extended, read_only=True).worksheets[0]
    matrix = load_workbook(a.matrix, read_only=True)['Sparse']
    species = json.loads(Path('tools/data/avilist.json').read_bytes())['species']
    names = bridge(ext.values, matrix.values, {b['id']: b['la'] for b in species})
    print(len(names), {l: sum(l in r for r in names.values()) for l in ('zh','ja')}, flush=True)
    if not names:
        args.error('Empty join')
    with tempfile.TemporaryDirectory() as tmp:
        for path in ('apps/web', 'packages', 'tools/data'):
            shutil.copytree(path, Path(tmp)/path, ignore=shutil.ignore_patterns('dist','node_modules','__pycache__','*.xlsx','*.birdlate','av26-*'))
        for path in ('package.json','vite.config.ts','tsconfig.json'):
            shutil.copy(path, tmp)
        (Path(tmp)/'node_modules').symlink_to(root/'node_modules')
        try:
            os.chdir(tmp)
            build(names)
            pack()
            Path('apps/web/public/DATA-NOTICE.txt').open('a').write(
                'LOCAL ONLY. Cornell Lab of Ornithology, eBird 27 Oct 2026 Sparse. Do not redistribute.\n')
            subprocess.run(['node_modules/.bin/vite','build'], check=True)
            shutil.copytree('apps/web/dist', dest)
        finally:
            os.chdir(root)


if __name__ == '__main__':
    main()
