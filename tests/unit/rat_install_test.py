"""Preflight tests for the rat-prime-minister example installer."""
import importlib.util
import os
import unittest
from unittest.mock import patch


def load_installer():
    path = os.path.join(
        os.path.dirname(__file__),
        '..',
        '..',
        'examples',
        'active',
        'rat-prime-minister',
        'tools',
        'install.py',
    )
    spec = importlib.util.spec_from_file_location('rat_install', os.path.abspath(path))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class RatInstallTest(unittest.TestCase):
    def test_missing_edge_tts_reports_setup_for_the_active_interpreter(self):
        installer = load_installer()
        with patch.object(installer.importlib, 'import_module', side_effect=ImportError):
            with self.assertRaisesRegex(SystemExit, 'requires edge-tts') as ctx:
                installer.require_edge_tts()

        self.assertIn(f'"{installer.sys.executable}" -m pip install -r', str(ctx.exception))
        self.assertIn('tools', str(ctx.exception))
        self.assertIn('requirements.txt', str(ctx.exception))


if __name__ == '__main__':
    unittest.main()
