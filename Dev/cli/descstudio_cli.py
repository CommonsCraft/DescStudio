#!/usr/bin/env python3
# @module: descstudio.cli.descstudio_cli
# @purpose: Zero-dependency CLI for WAV silence-gap scanning, narration normalization, AD cue linting, and batch VTT/SRT export.
# @depends-on: argparse, json, math, pathlib, struct, sys, typing, wave, descstudio_batch
# @exports: detect_silence_gaps, lint_project, export_webvtt, scan_wav_file, main
"""Zero-dependency Windows/Linux CLI for DescStudio."""

from __future__ import annotations

import argparse
import json
import math
import struct
import sys
import wave
from pathlib import Path
from typing import Any

from descstudio_batch import (
    batch_export_projects,
    normalize_wav_file,
    resolve_track_cues,
)

MIN_RMS = 1e-6


def _read_wav_mono_samples(wav_path: Path) -> tuple[list[float], int]:
    """Read an 8-bit or 16-bit PCM WAV file into normalized [-1.0, 1.0] mono floats."""
    with wave.open(str(wav_path), "rb") as wf:
        channels = wf.getnchannels()
        sampwidth = wf.getsampwidth()
        sample_rate = wf.getframerate()
        nframes = wf.getnframes()
        raw = wf.readframes(nframes)

    if sampwidth not in {1, 2} or channels < 1 or sample_rate <= 0:
        raise ValueError(
            f"Unsupported WAV format (channels={channels}, width={sampwidth}, rate={sample_rate})."
        )

    mono: list[float] = []
    if sampwidth == 2:
        total = len(raw) // 2
        ints = struct.unpack(f"<{total}h", raw[: total * 2])
        for i in range(0, len(ints), channels):
            frame_slice = ints[i : i + channels]
            mono.append(sum(frame_slice) / (channels * 32768.0))
    else:
        for i in range(0, len(raw), channels):
            frame_slice = raw[i : i + channels]
            mono.append(sum((b - 128) / 128.0 for b in frame_slice) / channels)
    return mono, sample_rate


def detect_silence_gaps(
    samples: list[float],
    sample_rate: int,
    *,
    threshold_db: float = -38.0,
    min_gap_sec: float = 1.5,
    frame_ms: int = 50,
) -> list[dict[str, Any]]:
    """Detect contiguous RMS silence intervals meeting `min_gap_sec`."""
    if not samples or sample_rate <= 0:
        return []
    frame_len = max(1, round((sample_rate * frame_ms) / 1000))
    gaps: list[dict[str, Any]] = []
    in_gap = False
    gap_start = 0
    db_sum = 0.0
    db_count = 0

    total_frames = len(samples) // frame_len
    for f in range(total_frames):
        offset = f * frame_len
        chunk = samples[offset : offset + frame_len]
        rms = math.sqrt(sum(s * s for s in chunk) / frame_len)
        db = 20.0 * math.log10(max(rms, MIN_RMS))
        if db <= threshold_db:
            if not in_gap:
                in_gap = True
                gap_start = f
                db_sum = 0.0
                db_count = 0
            db_sum += db
            db_count += 1
        elif in_gap:
            start_sec = (gap_start * frame_len) / sample_rate
            end_sec = (f * frame_len) / sample_rate
            dur = end_sec - start_sec
            if dur >= min_gap_sec:
                gaps.append(
                    {
                        "id": f"gap-{len(gaps) + 1}",
                        "startSec": round(start_sec, 2),
                        "endSec": round(end_sec, 2),
                        "durationSec": round(dur, 2),
                        "averageDb": round(db_sum / max(1, db_count), 1),
                    }
                )
            in_gap = False

    if in_gap:
        start_sec = (gap_start * frame_len) / sample_rate
        end_sec = len(samples) / sample_rate
        dur = end_sec - start_sec
        if dur >= min_gap_sec:
            gaps.append(
                {
                    "id": f"gap-{len(gaps) + 1}",
                    "startSec": round(start_sec, 2),
                    "endSec": round(end_sec, 2),
                    "durationSec": round(dur, 2),
                    "averageDb": round(db_sum / max(1, db_count), 1),
                }
            )
    return gaps


def scan_wav_file(
    wav_path: Path, *, threshold_db: float = -38.0, min_gap_sec: float = 1.5
) -> dict[str, Any]:
    """Scan a local PCM WAV file and return detected silence gaps."""
    samples, rate = _read_wav_mono_samples(wav_path)
    gaps = detect_silence_gaps(
        samples, rate, threshold_db=threshold_db, min_gap_sec=min_gap_sec
    )
    return {
        "file": wav_path.name,
        "sampleRate": rate,
        "durationSec": round(len(samples) / rate, 2),
        "gaps": gaps,
    }


def estimate_cue_duration_sec(text: str, wpm: int = 150) -> float:
    """Estimate spoken duration in seconds for an Audio Description cue."""
    words = len([w for w in str(text or "").strip().split() if w])
    if words == 0:
        return 0.0
    return round((words / max(60, wpm)) * 60.0 + 0.35, 2)


def lint_project(project: dict[str, Any], *, wpm: int = 150) -> dict[str, Any]:
    """Run deterministic timing, overlap, and overflow checks on a DescStudio JSON project."""
    issues: list[dict[str, Any]] = []
    if not str(project.get("title") or "").strip():
        issues.append(
            {
                "code": "WARN-TITLE",
                "severity": "warn",
                "message": "Project title is blank.",
            }
        )

    cues = sorted(project.get("cues") or [], key=lambda c: float(c.get("startSec", 0)))
    for idx, cue in enumerate(cues, start=1):
        cid = str(cue.get("id") or f"cue-{idx}")
        text = str(cue.get("text") or "").strip()
        start = float(cue.get("startSec", 0))
        end = float(cue.get("endSec", 0))
        if not text:
            issues.append(
                {
                    "code": "ERR-EMPTY",
                    "severity": "error",
                    "cueId": cid,
                    "message": f"Cue {idx} has empty text.",
                }
            )
        if end <= start:
            issues.append(
                {
                    "code": "ERR-RANGE",
                    "severity": "error",
                    "cueId": cid,
                    "message": f"Cue {idx} endSec must exceed startSec.",
                }
            )
            continue
        est = estimate_cue_duration_sec(text, wpm)
        win = end - start
        if est > win + 0.15:
            issues.append(
                {
                    "code": "WARN-OVERFLOW",
                    "severity": "warn",
                    "cueId": cid,
                    "message": f"Cue {idx} needs ~{est:.1f}s at {wpm} WPM, exceeding its {win:.1f}s window.",
                }
            )
        if idx < len(cues):
            next_start = float(cues[idx].get("startSec", 0))
            if end > next_start:
                issues.append(
                    {
                        "code": "WARN-OVERLAP",
                        "severity": "warn",
                        "cueId": cid,
                        "message": f"Cue {idx} overlaps next cue at {next_start:.1f}s.",
                    }
                )

    errors = sum(1 for x in issues if x["severity"] == "error")
    warns = sum(1 for x in issues if x["severity"] == "warn")
    score = max(0, min(100, 100 - errors * 20 - warns * 10))
    return {
        "score": score,
        "cueCount": len(cues),
        "errorCount": errors,
        "warnCount": warns,
        "issues": issues,
    }


def _fmt_vtt(sec: float) -> str:
    ms_total = max(0, round(sec * 1000))
    hrs = ms_total // 3600000
    mins = (ms_total % 3600000) // 60000
    secs = (ms_total % 60000) // 1000
    ms = ms_total % 1000
    return f"{hrs:02d}:{mins:02d}:{secs:02d}.{ms:03d}"


def export_webvtt(project: dict[str, Any], *, lang: str | None = None) -> str:
    """Serialize cues into a valid WebVTT document with Apache-2.0 AS-IS notice."""
    title = str(project.get("title") or "Untitled").replace("\n", " ").strip()
    track_lang, track_label, cues = resolve_track_cues(project, lang)
    lines = [
        "WEBVTT",
        "",
        "NOTE CommonsCraft DescStudio (Apache-2.0, AS-IS, operated autonomously by Miles)",
        f"NOTE Project: {title}",
        f"NOTE Language: {track_lang} ({track_label})",
    ]
    for idx, cue in enumerate(cues, start=1):
        lines.extend(
            [
                "",
                str(idx),
                f"{_fmt_vtt(float(cue.get('startSec', 0)))} --> {_fmt_vtt(float(cue.get('endSec', 0)))}",
                str(cue.get("text") or "").replace("\n", " ").strip(),
            ]
        )
    return "\n".join(lines) + "\n"


def main(argv: list[str] | None = None) -> int:
    """CLI entrypoint for `scan-wav` and `lint` subcommands."""
    parser = argparse.ArgumentParser(
        description="DescStudio CLI (CommonsCraft Software, Apache-2.0, AS-IS)"
    )
    sub = parser.add_subparsers(dest="cmd", required=True)

    scan_p = sub.add_parser(
        "scan-wav", help="Detect silence gaps inside a local PCM WAV file."
    )
    scan_p.add_argument("wav_path", type=Path)
    scan_p.add_argument("--threshold-db", type=float, default=-38.0)
    scan_p.add_argument("--min-gap", type=float, default=1.5)
    scan_p.add_argument("--json", action="store_true")

    lint_p = sub.add_parser(
        "lint", help="Lint a .descstudio.json project and optionally export WebVTT."
    )
    lint_p.add_argument("project_path", type=Path)
    lint_p.add_argument("--wpm", type=int, default=150)
    lint_p.add_argument("--lang", type=str, default=None)
    lint_p.add_argument("--strict", action="store_true")
    lint_p.add_argument("--export-vtt", type=Path, default=None)
    lint_p.add_argument("--json", action="store_true")

    batch_p = sub.add_parser(
        "batch-export", help="Batch-lint and export *.descstudio.json files."
    )
    batch_p.add_argument("input_dir", type=Path)
    batch_p.add_argument("--out-dir", type=Path, required=True)
    batch_p.add_argument("--formats", type=str, default="vtt,srt")
    batch_p.add_argument("--all-langs", action="store_true")
    batch_p.add_argument("--wpm", type=int, default=150)
    batch_p.add_argument("--strict", action="store_true")
    batch_p.add_argument("--json", action="store_true")

    norm_p = sub.add_parser(
        "normalize-wav", help="Normalize a 16-bit PCM WAV narration clip."
    )
    norm_p.add_argument("in_wav", type=Path)
    norm_p.add_argument("out_wav", type=Path)
    norm_p.add_argument("--target-db", type=float, default=-16.0)
    norm_p.add_argument("--json", action="store_true")

    args = parser.parse_args(argv)
    if args.cmd == "scan-wav":
        res = scan_wav_file(
            args.wav_path, threshold_db=args.threshold_db, min_gap_sec=args.min_gap
        )
        if args.json:
            print(json.dumps(res, indent=2))
        else:
            print(
                f"{res['file']}: {len(res['gaps'])} gap(s) across {res['durationSec']}s"
            )
        return 0

    if args.cmd == "lint":
        project = json.loads(args.project_path.read_text(encoding="utf-8-sig"))
        lint_cues = resolve_track_cues(project, args.lang)[2]
        summary = lint_project({**project, "cues": lint_cues}, wpm=args.wpm)
        if args.export_vtt is not None:
            args.export_vtt.write_text(
                export_webvtt(project, lang=args.lang), encoding="utf-8", newline="\n"
            )
        if args.json:
            print(json.dumps(summary, indent=2))
        else:
            print(
                f"Score: {summary['score']}/100 ({summary['errorCount']} errors, {summary['warnCount']} warnings)"
            )
        if args.strict and (summary["errorCount"] > 0 or summary["warnCount"] > 0):
            return 2
        return 0

    if args.cmd == "batch-export":
        formats = {
            fmt.strip().lower() for fmt in args.formats.split(",") if fmt.strip()
        }
        manifest = batch_export_projects(
            args.input_dir,
            args.out_dir,
            formats=formats or {"vtt"},
            all_langs=bool(args.all_langs),
            lint_fn=lint_project,
            vtt_fn=export_webvtt,
            wpm=args.wpm,
        )
        if args.json:
            print(json.dumps(manifest, indent=2))
        else:
            print(f"Batch exported {manifest['count']} project(s) into {args.out_dir}")
        if args.strict and manifest["anyIssues"]:
            return 2
        return 0

    if args.cmd == "normalize-wav":
        res = normalize_wav_file(args.in_wav, args.out_wav, target_db=args.target_db)
        if args.json:
            print(json.dumps(res, indent=2))
        else:
            print(
                f"Normalized {res['input']} -> {res['output']} (gain={res['gainApplied']}x)"
            )
        return 0

    return 1


if __name__ == "__main__":
    sys.exit(main())
