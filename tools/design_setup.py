"""Offline skill verification and launch. Only --engine may fetch the pinned CLI."""
import argparse
from hashlib import sha256
import os
from pathlib import Path
import platform
import re
import sys
from tempfile import NamedTemporaryFile
from urllib.request import urlopen
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / '.agents/skills/impeccable'
HOME = ROOT / '.impeccable/local'
RELEASE = 'https://github.com/pbakaus/impeccable/releases/download/'
REPAIR = 'Run python3 tools/design_setup.py --engine'


def local(path):
    current = ROOT
    for part in path.relative_to(ROOT).parts:
        current /= part
        if part == '..' or current.is_symlink():
            raise SystemExit(f'Unsafe project path: {current}')
    return path


def manifest():
    result = {}
    for line in local(ROOT / 'tools/impeccable.sha256').read_text().splitlines():
        digest, name = line.split()
        result[ROOT / name] = digest
    return result


def checked(data, digest, label):
    if sha256(data).hexdigest() != digest:
        raise SystemExit(f'Checksum mismatch: {label}')
    return data


def engine_spec():
    files = manifest()

    def read(name):
        path = local(SKILL / 'scripts' / name)
        return checked(path.read_bytes(), files.get(path), name).decode()

    version = read('VERSION').strip()
    if not re.fullmatch(r'[0-9]+\.[0-9]+\.[0-9]+', version):
        raise SystemExit('Invalid pinned engine version')
    machine = platform.machine()
    arch = {'x86_64': 'x64', 'aarch64': 'arm64', 'arm64': 'arm64'}.get(machine)
    asset = f'impeccable-{platform.system().lower()}-{arch}'
    entries = [line.split() for line in read('engine-checksums.txt').splitlines()]
    matches = [row[2] for row in entries if len(row) == 3 and row[:2] == [version, asset]]
    if not arch or len(matches) != 1 or not re.fullmatch('[0-9a-f]{64}', matches[0]):
        raise SystemExit(f'Unsupported platform or missing unique checksum: {machine}, {asset}')
    path = local(HOME / 'bin' / version / 'impeccable')
    return path, matches[0], f'{RELEASE}engine-v{version}/{asset}'


def digest(stream):
    h = sha256()
    for block in iter(lambda: stream.read(1024 * 1024), b''):
        h.update(block)
    return h.hexdigest()


def provision(path, expected, url):
    if path.is_file():
        with path.open('rb') as current:
            if digest(current) == expected:
                path.chmod(0o700)
                return
    path.parent.mkdir(parents=True, exist_ok=True)
    with urlopen(url, timeout=60) as response:
        data = checked(response.read(), expected, url)
    with NamedTemporaryFile(dir=path.parent, delete=False) as tmp:
        try:
            tmp.write(data)
            tmp.flush()
            os.fchmod(tmp.fileno(), 0o700)
            os.replace(tmp.name, path)
        finally:
            Path(tmp.name).unlink(missing_ok=True)


def launch(args):
    path, expected, _ = engine_spec()
    if not path.is_file() or not os.access(path, os.X_OK):
        raise SystemExit(f'Missing or non-executable project engine. {REPAIR}')
    os.chdir(ROOT)
    local(HOME / '.impeccable/config.json')
    env = {k: v for k, v in os.environ.items()
           if not k.startswith(('IMPECCABLE_', 'XDG_', 'LD_', 'DYLD_'))}
    env.update(PATH=os.defpath, HOME=str(HOME), XDG_CONFIG_HOME=str(local(HOME / 'config')),
               XDG_CACHE_HOME=str(local(HOME / 'cache')), IMPECCABLE_HOME=str(HOME),
               IMPECCABLE_SKILL_DIR=str(SKILL), IMPECCABLE_SELF=str(ROOT / 'tools/design'),
               IMPECCABLE_OFFLINE='1', IMPECCABLE_NO_UPDATE_CHECK='1', DO_NOT_TRACK='1')
    with path.open('rb') as engine:
        if digest(engine) != expected:
            raise SystemExit(f'Project engine checksum mismatch. {REPAIR}')
        # Linux supports executing the very descriptor we just verified.
        if os.execve in os.supports_fd:
            os.set_inheritable(engine.fileno(), True)
            os.execve(engine.fileno(), [str(path), *args], env)
        os.execve(str(path), [str(path), *args], env)


def verify(archive_path):
    files = manifest()
    for path, expected in files.items():
        checked(local(path).read_bytes(), expected, path)
    if not os.access(SKILL / 'scripts/impeccable', os.X_OK):
        raise SystemExit('Missing launcher execute permission')
    print(len(files), 'verified files', flush=True)
    if archive_path:
        checked(archive_path.read_bytes(), 'd63f7aa169d6f7f8840e5f503cc1bc63a4e9a993350e4e84638437f8f869c586', archive_path)
        with ZipFile(archive_path) as archive:
            names = [n for n in archive.namelist()
                     if n.startswith('.agents/skills/impeccable/') and not n.endswith('/')]
            if len(set(names)) != 68:
                raise SystemExit('Unexpected release layout')
            for name in names:
                checked(archive.read(name), files[ROOT / name], name)
            print(len(names), 'upstream files matched', flush=True)


def main():
    if sys.argv[1:2] == ['--run']:
        launch(sys.argv[2:])
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--archive', type=Path)
    parser.add_argument('--engine', action='store_true')
    args = parser.parse_args()
    verify(args.archive)
    if args.engine:
        provision(*engine_spec())
        launch(['telemetry', 'off'])


if __name__ == '__main__':
    try:
        main()
    except OSError as exc:
        raise SystemExit(f'Impeccable: {exc}') from exc
