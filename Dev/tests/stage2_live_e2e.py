#!/usr/bin/env python3
# @module: descstudio.tests.stage2_live_e2e
# @purpose: Stage 2 live e2e-qa orchestrator running visible Chrome QA and Python CLI verification.
# @depends-on: json, pathlib, subprocess, sys
# @exports: main
"""Runs live Stage 2 e2e-qa browser verification and Python CLI unit checks."""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

DEV_ROOT = Path(__file__).resolve().parents[1]


def main() -> int:
    """Execute Stage 2 live browser QA and Python CLI unit checks."""
    browser_script = DEV_ROOT / "tests" / "e2e" / "browser_qa.mjs"
    cli_tests = DEV_ROOT / "cli" / "test_descstudio_cli.py"

    node_proc = subprocess.run(
        ["node", str(browser_script)], cwd=str(DEV_ROOT), check=False
    )
    if node_proc.returncode != 0:
        return node_proc.returncode

    py_proc = subprocess.run(
        [sys.executable, str(cli_tests), "-v"], cwd=str(DEV_ROOT), check=False
    )
    if py_proc.returncode != 0:
        return py_proc.returncode

    print(json.dumps({"suite": "e2e-qa", "stage2Passed": True}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
