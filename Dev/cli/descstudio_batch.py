#!/usr/bin/env python3
# @module: descstudio.cli.descstudio_batch
# @purpose: Batch directory VTT/SRT export, multi-language track resolution, and local PCM WAV loudness normalization helpers.
# @depends-on: json, math, pathlib, struct, wave
# @exports: resolve_track_cues, export_srt_text, normalize_wav_file, batch_export_projects

from __future__ import annotations

import json
import math
import struct
import wave
from pathlib import Path
from typing import Any


def resolve_track_cues(
    project: dict[str, Any], lang: str | None = None
) -> tuple[str, str, list[dict[str, Any]]]:
    """Return (lang, label, sorted_cues) for primary or alternate language track."""
    primary_lang = str(project.get("language") or "en").strip().lower() or "en"
    primary_label = str(project.get("languageLabel") or "English").strip() or "English"
    base_cues = sorted(
        project.get("cues") or [], key=lambda c: float(c.get("startSec", 0))
    )

    target = (lang or primary_lang).strip().lower()
    if target == primary_lang:
        return primary_lang, primary_label, [dict(c) for c in base_cues]

    alt_tracks = project.get("altTracks") or []
    found = next(
        (t for t in alt_tracks if str(t.get("lang") or "").strip().lower() == target),
        None,
    )
    if not isinstance(found, dict):
        return target, target.upper(), [{**c, "text": ""} for c in base_cues]

    text_map = (
        found.get("textByCueId") if isinstance(found.get("textByCueId"), dict) else {}
    )
    label = str(found.get("label") or target.upper()).strip() or target.upper()
    localized = [
        {**c, "text": str(text_map.get(str(c.get("id") or ""), ""))} for c in base_cues
    ]
    return target, label, localized


def _fmt_srt(sec: float) -> str:
    ms_total = max(0, round(sec * 1000))
    hrs = ms_total // 3600000
    mins = (ms_total % 3600000) // 60000
    secs = (ms_total % 60000) // 1000
    ms = ms_total % 1000
    return f"{hrs:02d}:{mins:02d}:{secs:02d},{ms:03d}"


def export_srt_text(project: dict[str, Any], lang: str | None = None) -> str:
    """Serialize cues into SRT subtitle text for a selected track."""
    _, _, cues = resolve_track_cues(project, lang)
    chunks: list[str] = []
    for idx, cue in enumerate(cues, start=1):
        start_s = _fmt_srt(float(cue.get("startSec", 0)))
        end_s = _fmt_srt(float(cue.get("endSec", 0)))
        text = str(cue.get("text") or "").replace("\n", " ").strip()
        chunks.append(f"{idx}\n{start_s} --> {end_s}\n{text}")
    return ("\n\n".join(chunks) + "\n") if chunks else ""


def normalize_wav_file(
    in_path: Path,
    out_path: Path,
    *,
    target_db: float = -16.0,
    peak_ceiling: float = 0.92,
) -> dict[str, Any]:
    """Normalize a 16-bit PCM WAV narration file toward target RMS dBFS with peak-safe limiting."""
    with wave.open(str(in_path), "rb") as wf:
        channels = wf.getnchannels()
        sampwidth = wf.getsampwidth()
        rate = wf.getframerate()
        raw = wf.readframes(wf.getnframes())
    if sampwidth != 2 or channels < 1 or rate <= 0:
        raise ValueError("normalize-wav supports 16-bit PCM WAV files.")

    samples = list(struct.unpack(f"<{len(raw) // 2}h", raw))
    floats = [s / 32768.0 for s in samples]
    active = [s for s in floats if abs(s) > 0.002]
    if not active:
        gain = 1.0
        before_db = -96.0
    else:
        rms = math.sqrt(sum(s * s for s in active) / len(active))
        before_db = 20.0 * math.log10(max(1e-6, rms))
        gain_db = max(-12.0, min(18.0, target_db - before_db))
        gain = 10.0 ** (gain_db / 20.0)
        max_peak = max((abs(s) for s in floats), default=0.0)
        if max_peak * gain > peak_ceiling and max_peak > 0.0:
            gain = peak_ceiling / max_peak

    scaled = [max(-32767, min(32767, round(s * gain * 32767.0))) for s in floats]
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(out_path), "wb") as wf:
        wf.setnchannels(channels)
        wf.setsampwidth(2)
        wf.setframerate(rate)
        wf.writeframes(struct.pack(f"<{len(scaled)}h", *scaled))

    return {
        "input": in_path.name,
        "output": out_path.name,
        "beforeRmsDb": round(before_db, 2),
        "gainApplied": round(gain, 4),
    }


def batch_export_projects(
    input_dir: Path,
    out_dir: Path,
    *,
    formats: set[str],
    all_langs: bool,
    lint_fn: Any,
    vtt_fn: Any,
    wpm: int = 150,
) -> dict[str, Any]:
    """Batch-lint and export all *.descstudio.json files under input_dir into out_dir."""
    out_dir.mkdir(parents=True, exist_ok=True)
    files = sorted(input_dir.glob("*.descstudio.json"))
    results: list[dict[str, Any]] = []
    any_issues = False

    for file_path in files:
        project = json.loads(file_path.read_text(encoding="utf-8-sig"))
        stem = file_path.name.removesuffix(".descstudio.json")
        primary_lang = str(project.get("language") or "en").strip().lower() or "en"
        track_langs = [primary_lang]
        if all_langs:
            for alt in project.get("altTracks") or []:
                code = str(alt.get("lang") or "").strip().lower()
                if code and code not in track_langs:
                    track_langs.append(code)

        exported_files: list[str] = []
        summaries: dict[str, Any] = {}
        for lang in track_langs:
            lang_cues = resolve_track_cues(project, lang)[2]
            summary = lint_fn({**project, "cues": lang_cues}, wpm=wpm)
            summaries[lang] = summary
            if summary["errorCount"] > 0 or summary["warnCount"] > 0:
                any_issues = True
            suffix = "" if lang == primary_lang else f".{lang}"
            if "vtt" in formats:
                dest_vtt = out_dir / f"{stem}{suffix}.vtt"
                dest_vtt.write_text(
                    vtt_fn(project, lang=lang), encoding="utf-8", newline="\n"
                )
                exported_files.append(dest_vtt.name)
            if "srt" in formats:
                dest_srt = out_dir / f"{stem}{suffix}.srt"
                dest_srt.write_text(
                    export_srt_text(project, lang=lang), encoding="utf-8", newline="\n"
                )
                exported_files.append(dest_srt.name)

        results.append(
            {
                "source": file_path.name,
                "tracks": track_langs,
                "exported": exported_files,
                "summaries": summaries,
            }
        )

    manifest = {"count": len(results), "anyIssues": any_issues, "projects": results}
    (out_dir / "batch_manifest.json").write_text(
        json.dumps(manifest, indent=2), encoding="utf-8", newline="\n"
    )
    return manifest
