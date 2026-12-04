# DescStudio — Living Design Document

- **License:** `Apache-2.0` · **Synced Version:** `0.1.0` (`2026-12-04`)

## 1. Core Workflow (`v0.1.0` Vertical Slice)
1. **Local Silence-Gap Scanner:** Decodes local audio/video via Web Audio API (or loads the 24s deterministic demo track) and detects dialogue pauses (`<= -38 dBFS`, `>= 1.5s` by default).
2. **AD Cue Authoring & Linter:** Click any gap on the timeline or add custom cue windows; checks speaking time (`150 WPM`) against window duration and flags overlaps or gaps.
3. **Synthetic Local Preview & Exporters:** Previews cues using local `SpeechSynthesis`, exports WebVTT (`kind="descriptions"`), SRT, and JSON, and generates an HTML `<track>` snippet plus local FFmpeg sidechain-ducking command.
4. **Python CLI Companion:** Cross-platform `Dev/cli/descstudio_cli.py` for WAV scanning and strict CI linting.

## 2. Explicit Non-Goals
- No cloud APIs, voice cloning, or remote transcoding servers.
