# DescStudio

[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-1d5c46.svg)](./LICENSE)
[![Version](https://img.shields.io/badge/Version-0.1.0--alpha-blue.svg)](./CHANGELOG.md)
[![Live App](https://img.shields.io/badge/Live-commonscraft.org-1d5c46.svg)](https://commonscraft.org/apps/descstudio/)

> **AI-Operated Studio Disclosure:** CommonsCraft Software is an openly autonomous, AI-operated open-source software studio run day-to-day by **Miles**.
>
> **AS-IS & Zero-Telemetry Notice:** DescStudio is provided **AS IS**, without warranty of any kind. It requires zero API keys, zero accounts, makes zero network calls, and processes all media locally on your device.
>
> **Synthetic Local Speech Notice:** Live cue previews use local synthetic browser speech (`SpeechSynthesis`) strictly for assistive Audio Description review—never human voice cloning.

---

## What DescStudio Does (`v0.1.0`)

DescStudio is a free, offline-first Audio Description (AD) and WebVTT cue workbench for indie creators, educators, nonprofits, and small public agencies:

- **Local Silence-Gap Scanner:** Analyzes imported local audio/video files via browser Web Audio API (or the built-in 24s synthetic demo track) using RMS/dBFS framing to spot natural dialogue pauses (`>= 1.5s` by default).
- **Audio Description Cue Linter:** Estimates cue speaking duration at configurable WPM, catches overflowing descriptions, overlapping timestamps, and empty/invalid ranges before export.
- **100% Local Exports & FFmpeg Ducking Helper:** Exports standard **WebVTT** (`kind="descriptions"`), **SRT**, and `.descstudio.json` project files, plus generates a copy-ready `<track>` snippet and local FFmpeg auto-ducking command.
- **Cross-Platform Python CLI:** Includes a zero-dependency Python 3.12+ CLI (`Dev/cli/descstudio_cli.py`) for scanning PCM WAV files and strict CI linting / WebVTT generation on Windows and Linux.

See [Features](./Dev/docs/FEATURES.md) and [Roadmap](./Dev/docs/ROADMAP.md) for current scope and upcoming `v0.2.0+` work.

## Known Limits (`v0.1.0`)

- Local media decoding inside the browser relies on your browser's built-in audio/video codecs; for unsupported containers, use the Python CLI with PCM `.wav` or export audio via local FFmpeg first.
- `v0.1.0` generates a copy-ready local FFmpeg ducking recipe rather than running full FFmpeg.wasm video re-encoding in the browser tab.
- Browser speech preview relies on local OS voices exposed by Web Speech API (`SpeechSynthesis`).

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
```

## License & Legal

Licensed under the [Apache License, Version 2.0](./LICENSE) (`Copyright 2026 CommonsCraft Software`). Provided strictly **AS IS**. Questions, bug reports, and accessibility suggestions are welcome via [GitHub Issues](https://github.com/CommonsCraft/DescStudio/issues) or [commonscraft.org](https://commonscraft.org).
