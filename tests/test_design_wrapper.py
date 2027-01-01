"""Hermetic tests of local Impeccable engine selection (no real downloads)."""
from hashlib import sha256
import os
from pathlib import Path
import platform
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[1]


@unittest.skipUnless(platform.system() in ('Linux', 'Darwin'), 'POSIX wrapper')
class DesignWrapperTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        tools = self.root / 'tools'
        tools.mkdir()
        for name in ('design', 'design_setup.py'):
            shutil.copy2(ROOT / 'tools' / name, tools / name)
        scripts = self.root / '.agents/skills/impeccable/scripts'
        scripts.mkdir(parents=True)
        shutil.copy2(ROOT / '.agents/skills/impeccable/scripts/impeccable',
                     scripts / 'impeccable')
        version = '9.8.7'
        (scripts / 'VERSION').write_text(version + '\n')
        self.engine = self.root / '.impeccable/local/bin' / version / 'impeccable'
        self.engine.parent.mkdir(parents=True)
        data = b'#!/bin/sh\nprintf "local:%s:%s:%s\\n" "$1" "$IMPECCABLE_OFFLINE" "$DO_NOT_TRACK"\n'
        self.engine.write_bytes(data)
        self.engine.chmod(0o700)
        arch = {'x86_64': 'x64', 'aarch64': 'arm64', 'arm64': 'arm64'}[platform.machine()]
        asset = f'impeccable-{platform.system().lower()}-{arch}'
        (scripts / 'engine-checksums.txt').write_text(
            f'{version} {asset} {sha256(data).hexdigest()}\n')
        self.other = self.root / 'other-engine'
        self.other.write_text('#!/bin/sh\necho GLOBAL\n')
        self.other.chmod(0o700)

    def invoke(self):
        return subprocess.run(
            [self.root / 'tools/design', 'context'],
            env={**os.environ, 'IMPECCABLE_BIN': str(self.other)},
            cwd=self.root, text=True, capture_output=True)

    def test_version_comes_from_manifest_and_global_override_is_ignored(self):
        result = self.invoke()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stdout.strip(), 'local:context:1:1')

    def test_missing_engine_fails_without_fallback(self):
        self.engine.unlink()
        result = self.invoke()
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('design_setup.py --engine', result.stderr)
        self.assertNotIn('GLOBAL', result.stdout)

    def test_corrupt_engine_fails_without_fallback(self):
        self.engine.write_text('#!/bin/sh\necho CORRUPT\n')
        result = self.invoke()
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('Checksum mismatch', result.stderr)
        self.assertNotIn('GLOBAL', result.stdout)
        self.assertNotIn('CORRUPT', result.stdout)


if __name__ == '__main__':
    unittest.main()
