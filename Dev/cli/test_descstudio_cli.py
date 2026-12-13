#!/usr/bin/env python3
# @module: descstudio.cli.test_descstudio_cli
# @purpose: Isolated unit tests for DescStudio Python CLI WAV scanner, linter, and WebVTT exporter.
# @depends-on: json, math, pathlib, struct, tempfile, unittest, wave, descstudio_cli
# @exports: DescStudioCliTests
"""Unit tests for DescStudio zero-dependency Python CLI."""

from __future__ import annotations

import json
import math
import struct
import sys
import tempfile
import unittest
import wave
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import descstudio_cli


def _write_test_wav(path: Path, sample_rate: int = 8000) -> None:
    """Generate a 6s PCM WAV with two 2s silence gaps."""
    frames: list[int] = []
    for i in range(sample_rate * 6):
        sec = i / sample_rate
        if (1.0 <= sec < 3.0) or (4.0 <= sec < 6.0):
            val = 0
        else:
            val = int(8000 * math.sin(2.0 * math.pi * 220.0 * sec))
        frames.append(val)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        wf.writeframes(struct.pack(f"<{len(frames)}h", *frames))


class DescStudioCliTests(unittest.TestCase):
    def test_scan_wav_detects_both_silence_gaps(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            wav_path = Path(tmp) / "sample.wav"
            _write_test_wav(wav_path)
            res = descstudio_cli.scan_wav_file(
                wav_path, threshold_db=-38.0, min_gap_sec=1.5
            )
            self.assertEqual(len(res["gaps"]), 2)
            self.assertGreaterEqual(res["gaps"][0]["durationSec"], 1.9)

    def test_strict_lint_flags_overflow_and_exports_vtt(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            proj_path = Path(tmp) / "sample.descstudio.json"
            vtt_path = Path(tmp) / "out.vtt"
            proj = {
                "title": "Clinic Welcome Video",
                "cues": [
                    {
                        "id": "cue-1",
                        "startSec": 1.0,
                        "endSec": 2.5,
                        "text": "One two three four five six seven eight nine ten eleven twelve thirteen words.",
                    }
                ],
            }
            proj_path.write_text(json.dumps(proj), encoding="utf-8")
            rc = descstudio_cli.main(
                ["lint", str(proj_path), "--strict", "--export-vtt", str(vtt_path)]
            )
            self.assertEqual(rc, 2)
            vtt_text = vtt_path.read_text(encoding="utf-8")
            self.assertIn("WEBVTT", vtt_text)
            self.assertIn("00:00:01.000 --> 00:00:02.500", vtt_text)

    def test_batch_export_all_langs_and_normalize_wav(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            in_dir = Path(tmp) / "projects"
            out_dir = Path(tmp) / "exports"
            in_dir.mkdir()
            proj = {
                "title": "Workshop Tour",
                "language": "en",
                "languageLabel": "English",
                "altTracks": [
                    {
                        "lang": "es",
                        "label": "Spanish",
                        "textByCueId": {"cue-1": "Se abre la puerta."},
                    }
                ],
                "cues": [
                    {
                        "id": "cue-1",
                        "startSec": 1.0,
                        "endSec": 5.0,
                        "text": "Door opens.",
                    }
                ],
            }
            (in_dir / "tour.descstudio.json").write_text(
                json.dumps(proj), encoding="utf-8"
            )
            rc = descstudio_cli.main(
                [
                    "batch-export",
                    str(in_dir),
                    "--out-dir",
                    str(out_dir),
                    "--formats",
                    "vtt,srt",
                    "--all-langs",
                    "--strict",
                ]
            )
            self.assertEqual(rc, 0)
            self.assertTrue((out_dir / "tour.vtt").exists())
            self.assertTrue((out_dir / "tour.es.vtt").exists())
            self.assertTrue((out_dir / "tour.srt").exists())
            self.assertTrue((out_dir / "tour.es.srt").exists())
            self.assertIn(
                "Se abre la puerta.",
                (out_dir / "tour.es.vtt").read_text(encoding="utf-8"),
            )

            quiet_wav = Path(tmp) / "quiet.wav"
            norm_wav = Path(tmp) / "norm.wav"
            _write_test_wav(quiet_wav)
            rc_norm = descstudio_cli.main(
                ["normalize-wav", str(quiet_wav), str(norm_wav)]
            )
            self.assertEqual(rc_norm, 0)
            self.assertTrue(norm_wav.exists())


if __name__ == "__main__":
    unittest.main()
