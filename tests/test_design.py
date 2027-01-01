"""Offline project-launcher tests. All executable fixtures are tiny local scripts."""
import hashlib
import io
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import design_setup as design

ENGINE = b'''#!/bin/sh
test "$1" = context || exit 12
test "$IMPECCABLE_OFFLINE:$IMPECCABLE_NO_UPDATE_CHECK:$DO_NOT_TRACK" = 1:1:1 || exit 13
test "$HOME" = "$PWD/.impeccable/local" || exit 14
test "$IMPECCABLE_SKILL_DIR" = "$PWD/.agents/skills/impeccable" || exit 15
test -z "$IMPECCABLE_BIN" || exit 16
git --version >/dev/null || exit 17
echo local
exit 23
'''


class Launcher(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.tools = self.root / 'tools'
        self.tools.mkdir()
        for name in ('design', 'design_setup.py'):
            shutil.copy(ROOT / 'tools' / name, self.tools)
        self.scripts = self.root / '.agents/skills/impeccable/scripts'
        self.scripts.mkdir(parents=True)
        self.trap = self.root / 'trap'
        self.trap.mkdir()
        for name in ('impeccable', 'curl', 'wget', 'git', 'python3', 'npx', 'node'):
            fake = self.trap / name
            fake.write_text('#!/bin/sh\necho "$0" >> "$TRACE"\necho impeccable-engine 0.1.57\n')
            fake.chmod(0o700)
        self.pin('0.1.57')

    def pin(self, version):
        self.exe = self.root / '.impeccable/local/bin' / version / 'impeccable'
        self.exe.parent.mkdir(parents=True)
        self.exe.write_bytes(ENGINE)
        self.exe.chmod(0o700)
        self.digest = hashlib.sha256(ENGINE).hexdigest()
        (self.scripts / 'VERSION').write_text(version)
        (self.scripts / 'engine-checksums.txt').write_text(''.join(
            f'{version} impeccable-{system}-{arch} {self.digest}\n'
            for system in ['linux', 'darwin'] for arch in ['x64', 'arm64']))
        (self.tools / 'impeccable.sha256').write_text(''.join(
            f'{hashlib.sha256(p.read_bytes()).hexdigest()}  {p.relative_to(self.root)}\n'
            for p in self.scripts.iterdir()))

    def invoke(self, code=1):
        trace = self.root / 'attempts'
        env = dict(PATH=f'{self.trap}:/usr/bin:/bin', TRACE=str(trace), HOME=str(self.trap),
                   IMPECCABLE_BIN=str(self.trap / 'impeccable'), IMPECCABLE_HOME=str(self.trap),
                   IMPECCABLE_SKILL_DIR=str(self.trap), XDG_CONFIG_HOME=str(self.trap))
        result = subprocess.run([self.tools / 'design', 'context'], cwd=self.trap, env=env,
                                capture_output=True, text=True, timeout=10)
        self.assertFalse(trace.exists())
        self.assertFalse((self.root / '.codex').exists())
        self.assertEqual(result.returncode, code, result.stderr)
        if code == 23:
            self.assertEqual(result.stdout.strip(), 'local')
        else:
            self.assertTrue(result.stderr)
        return result.stderr

    def test_environment_and_version(self):
        self.invoke(23)
        self.pin('0.1.58')
        self.invoke(23)

    def test_not_executable_or_missing(self):
        self.exe.chmod(0o600)
        self.invoke()
        self.exe.unlink()
        self.assertIn('--engine', self.invoke())

    def test_same_size_and_time_with_forged_stamp(self):
        before = self.exe.stat()
        self.exe.write_bytes(ENGINE.replace(b'local\nexit', b'other\nexit'))
        self.assertEqual(self.exe.stat().st_size, before.st_size)
        os.utime(self.exe, ns=(before.st_atime_ns, before.st_mtime_ns))
        self.exe.with_suffix('.verified').write_text(f'{self.digest} {before.st_size}\n')
        self.assertIn('checksum mismatch', self.invoke())

    def test_symlinks(self):
        other = self.root / 'other'
        self.exe.rename(other)
        self.exe.symlink_to(other)
        self.assertIn('Unsafe', self.invoke())
        self.exe.unlink()
        other.rename(self.exe)
        folder = self.exe.parent
        folder.rename(other)
        folder.symlink_to(other)
        self.assertIn('Unsafe', self.invoke())

    def test_config_escape(self):
        config = self.root / ".impeccable/local/.impeccable"
        config.symlink_to(self.trap)
        self.assertIn("Unsafe", self.invoke())

    def test_pin_tampering(self):
        (self.scripts / 'VERSION').write_text('../other')
        self.assertIn('Checksum mismatch', self.invoke())

    def test_unsupported(self):
        with patch.object(design.platform, 'machine', return_value='unknown'):
            with self.assertRaisesRegex(SystemExit, 'Unsupported'):
                design.engine_spec()

    def test_provision_failure_then_repair_and_reuse(self):
        self.exe.write_bytes(b'previous')
        with patch.object(design, 'urlopen', side_effect=[io.BytesIO(b'bad'), io.BytesIO(ENGINE)]) as fetch:
            with self.assertRaisesRegex(SystemExit, 'Checksum mismatch'):
                design.provision(self.exe, self.digest, 'fixture')
            self.assertEqual(self.exe.read_bytes(), b'previous')
            design.provision(self.exe, self.digest, 'fixture')
            self.invoke(23)
            design.provision(self.exe, self.digest, 'fixture')
            self.assertEqual(fetch.call_count, 2)
            self.assertEqual(list(self.exe.parent.iterdir()), [self.exe])


if __name__ == '__main__':
    unittest.main()
