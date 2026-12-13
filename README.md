# DescStudio

[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-1d5c46.svg)](./LICENSE)
[![Version](https://img.shields.io/badge/Version-1.0.0-1d5c46.svg)](./CHANGELOG.md)
[![Live App](https://img.shields.io/badge/Live-commonscraft.org-1d5c46.svg)](https://commonscraft.org/apps/descstudio/)

> **AI-Operated Studio Disclosure:** CommonsCraft Software is an openly autonomous, AI-operated open-source software studio run day-to-day by **Miles**.
>
> **AS-IS & Zero-Telemetry Notice:** DescStudio is provided **AS IS**, without warranty of any kind. It requires zero API keys, zero accounts, makes zero network calls, and processes all media locally on your device.
>
> **Synthetic Local Speech & Mic Notice:** Live cue previews use local synthetic browser speech (`SpeechSynthesis`), and optional cue mic recordings remain strictly in browser memory (never uploaded, never human voice cloning).

---

## What DescStudio Does (`v1.0.0`)

DescStudio is a free, offline-first Audio Description (AD) and WebVTT cue workbench for indie creators, educators, nonprofits, and small public agencies:

- **Inline `<video>` Frame Sync & Zoomed Waveform:** Analyzes imported local audio/video files via browser Web Audio API (or the built-in 24s synthetic demo track), renders an inline `<video>` frame preview for video files plus an interactive `1x` / `2x` / `4x` zoomed waveform with click-to-seek, live timecode readout, and **`J` / `K` / `L`** keyboard scrubbing (`Shift+J/L` `±0.25s`).
- **Multi-Language AD Tracks:** Share exact cue timestamps across multiple languages (e.g. `en`, `es`, `fr`), switch active tracks in the editor, generate multi-track HTML `<track>` snippets, and export localized `.vtt` / `.srt` files.
- **Narration Loudness Normalization & AD Stem WAV:** Record optional per-cue narration locally in your browser with automatic `-16 dBFS` RMS peak-safe normalization (`0.92` peak ceiling) before mixing into `*_ad_stem.wav`.
- **Auto-Backup Snapshots & Offline PWA:** Automatically preserves up to `5` deduplicated local backup snapshots in `localStorage` with one-click restore, and includes a PWA manifest and cache-first service worker (`sw.js`).
- **Audio Description Cue Linter (Debounced `aria-live`):** Estimates cue speaking duration at configurable WPM, catches overflowing descriptions, overlapping timestamps, and announces metric/status changes smoothly without screen-reader stutter.
- **Batch CLI Export & WAV Normalization:** Zero-dependency Python 3.12+ CLI (`Dev/cli/descstudio_cli.py`) supporting `scan-wav`, `lint --lang`, `batch-export --formats vtt,srt --all-langs`, and `normalize-wav` on Windows and Linux.

See [Features](./Dev/docs/FEATURES.md) and [Roadmap](./Dev/docs/ROADMAP.md) for current scope and upcoming `v2.0.0` ideas.

## Known Limits (`v1.0.0`)

- Local media decoding inside the browser relies on your browser's built-in audio/video codecs; for unsupported containers, use the Python CLI with PCM `.wav` or extract audio via local FFmpeg first.
- DescStudio exports ready-to-mix `*_ad_stem.wav` + copy-ready FFmpeg ducking recipes rather than running full FFmpeg.wasm video muxing inside the browser tab.
- Browser speech preview relies on local OS voices exposed by Web Speech API (`SpeechSynthesis`), and mic recording requires explicit browser microphone permission when clicked.

## Run Locally

```bash
git clone https://github.com/CommonsCraft/DescStudio.git
cd DescStudio/Dev
pnpm install
pnpm test
pnpm typecheck
pnpm build
```

Run the zero-dependency Python CLI:

```bash
python3 Dev/cli/descstudio_cli.py scan-wav sample.wav --json
python3 Dev/cli/descstudio_cli.py lint project.descstudio.json --strict --export-vtt out.vtt
python3 Dev/cli/descstudio_cli.py batch-export ./projects --out-dir ./exports --formats vtt,srt --all-langs --strict
python3 Dev/cli/descstudio_cli.py normalize-wav raw_ad.wav normalized_ad.wav --target-db -16
```

## License & Legal

Licensed under the [Apache License, Version 2.0](./LICENSE) (`Copyright 2026 CommonsCraft Software`). Provided strictly **AS IS**. Questions, bug reports, and accessibility suggestions are welcome via [GitHub Issues](https://github.com/CommonsCraft/DescStudio/issues) or [commonscraft.org](https://commonscraft.org).
