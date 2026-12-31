import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import vote_history_refresh as refresh


class EnsurePackagesTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        (self.root / "scripts").mkdir()
        self.env = self.root / "scripts/.venv"
        self.python = self.env / ("Scripts/python.exe" if refresh.sys.platform == "win32" else "bin/python")

    def run_bootstrap(self, probe):
        def create_env(directory, with_pip):
            self.assertTrue(with_pip)
            directory.mkdir()

        with (
            patch.object(refresh, "PROJECT_ROOT", self.root),
            patch.object(refresh.importlib.util, "find_spec", return_value=None),
            patch.object(refresh.sys, "prefix", "system"),
            patch.object(refresh.sys, "base_prefix", "system"),
            patch.object(refresh.sys, "argv", ["refresh.py", "genre"]),
            patch.object(refresh.subprocess, "run", side_effect=probe) as run,
            patch.object(refresh.subprocess, "call", return_value=0) as call,
            patch.object(refresh.venv, "create", side_effect=create_env) as create,
            self.assertRaises(SystemExit) as exit_error,
        ):
            refresh.ensure_packages()
        self.assertEqual(exit_error.exception.code, 0)
        call.assert_called_once_with([str(self.python), refresh.__file__, "genre"])
        return run, create

    def test_reuses_working_environment(self):
        self.env.mkdir()
        run, create = self.run_bootstrap(
            [subprocess.CompletedProcess([], 0, stderr="")]
        )
        run.assert_called_once()
        create.assert_not_called()

    def test_preserves_broken_environment_without_overwriting_previous_backup(self):
        self.env.mkdir()
        (self.env / "marker").write_text("keep")
        previous = self.root / "scripts/output/broken-python-venv"
        previous.mkdir(parents=True)
        (previous / "marker").write_text("older")
        _, create = self.run_bootstrap(
            [subprocess.CompletedProcess([], 1, stderr="Library not loaded")]
        )
        create.assert_called_once()
        self.assertEqual((previous / "marker").read_text(), "older")
        backup = self.root / "scripts/output/broken-python-venv-1"
        self.assertEqual((backup / "marker").read_text(), "keep")
        self.assertTrue(self.env.exists())

    def test_repairs_environment_with_missing_python(self):
        self.env.mkdir()
        _, create = self.run_bootstrap([FileNotFoundError("missing python")])
        create.assert_called_once()
        self.assertTrue((self.root / "scripts/output/broken-python-venv").exists())

    def test_creates_missing_environment(self):
        run, create = self.run_bootstrap([])
        run.assert_not_called()
        create.assert_called_once()


if __name__ == "__main__":
    unittest.main()
