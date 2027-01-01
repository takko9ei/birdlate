"""Verify vendored skill offline. --engine explicitly provisions a repo-local CLI."""
import argparse
from hashlib import sha256
import os
from pathlib import Path
import platform
import subprocess
from urllib.request import urlopen
from zipfile import ZipFile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--archive', type=Path)
engine_mode = parser.add_mutually_exclusive_group()
engine_mode.add_argument('--engine', action='store_true')
engine_mode.add_argument('--engine-path', action='store_true',
                         help='Print only the verified local engine path; never download')
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
skill = root / '.agents/skills/impeccable'
release = 'https://github.com/pbakaus/impeccable/releases/download/'


def check(data, digest, label):
    if sha256(data).hexdigest() != digest:
        raise SystemExit(f'Checksum mismatch: {label}')


def engine_spec():
    arch = {'x86_64': 'x64', 'aarch64': 'arm64', 'arm64': 'arm64'}[platform.machine()]
    asset = f'impeccable-{platform.system().lower()}-{arch}'
    version = (skill / 'scripts/VERSION').read_text().strip()
    hashes = (skill / 'scripts/engine-checksums.txt').read_text().splitlines()
    digest, = [s.split()[2] for s in hashes if s.startswith(f'{version} {asset} ')]
    dest = root / '.impeccable/local/bin' / version / 'impeccable'
    return version, asset, digest, dest


if args.engine_path:
    _, _, digest, dest = engine_spec()
    if not dest.is_file() or not os.access(dest, os.X_OK):
        raise SystemExit('Run python3 tools/design_setup.py --engine first')
    check(dest.read_bytes(), digest, dest)
    print(dest)
    raise SystemExit(0)


files = {}
for line in (root / 'tools/impeccable.sha256').read_text().splitlines():
    digest, name = line.split()
    check((root / name).read_bytes(), digest, name)
    files[name] = digest
if not os.access(skill / 'scripts/impeccable', os.X_OK):
    raise SystemExit('Missing launcher execute permission')
print(len(files), 'verified files')
if args.archive:
    check(args.archive.read_bytes(), 'd63f7aa169d6f7f8840e5f503cc1bc63a4e9a993350e4e84638437f8f869c586', args.archive)
    with ZipFile(args.archive) as archive:
        names = [n for n in archive.namelist()
                 if n.startswith('.agents/skills/impeccable/') and not n.endswith('/')]
        if len(set(names)) != 68:
            raise SystemExit('Unexpected release layout')
        for name in names:
            check(archive.read(name), files[name], name)
        print(len(names), 'upstream files matched')

if args.engine:
    version, asset, digest, dest = engine_spec()
    if not dest.exists():
        with urlopen(f'{release}engine-v{version}/{asset}', timeout=60) as response:
            data = response.read()
        check(data, digest, asset)
        dest.parent.mkdir(parents=True, exist_ok=True)
        with dest.open('xb') as stream:
            stream.write(data)
    check(dest.read_bytes(), digest, asset)
    dest.chmod(0o700)
    subprocess.run([root / 'tools/design', 'telemetry', 'off'], check=True)
