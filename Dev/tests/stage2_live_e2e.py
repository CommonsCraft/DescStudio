#!/usr/bin/env python3
# @module: descstudio.tests.stage2_live_e2e
# @purpose: Stage 2 live E2E orchestrator running browser QA and Python CLI tests for DescStudio.
# @depends-on: json, pathlib, subprocess, sys, urllib.request
# @exports: main
"""Runs live Stage 2 Chrome E2E + CLI checks for DescStudio."""

from __future__ import annotations

import json
from pathlib import Path
import subprocess
import sys
import urllib.error
import urllib.request

DEV_ROOT = Path(__file__).resolve().parents[1]
VIEWER_HEALTH_URL = "http://127.0.0.1:5005/api/v1/health"


def _check_test_viewer_health() -> bool:
    """Check whether local TestViewerHub (:5005) is listening without failing if offline."""
    try:
        with urllib.request.urlopen(VIEWER_HEALTH_URL, timeout=1.5) as resp:
            return resp.status == 200
    except (OSError, urllib.error.URLError):
        return False


def main() -> int:
    """Execute Stage 2 live browser QA and Python CLI unit checks."""
    viewer_online = _check_test_viewer_health()
    browser_script = DEV_ROOT / "tests" / "e2e" / "browser_qa.mjs"
    cli_tests = DEV_ROOT / "cli" / "test_descstudio_cli.py"

    node_proc = subprocess.run(["node", str(browser_script)], cwd=str(DEV_ROOT), check=False)
    if node_proc.returncode != 0:
        return node_proc.returncode

    py_proc = subprocess.run([sys.executable, str(cli_tests), "-v"], cwd=str(DEV_ROOT), check=False)
    if py_proc.returncode != 0:
        return py_proc.returncode

    print(json.dumps({"stage2Passed": True, "testViewerHubOnline": viewer_online}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
