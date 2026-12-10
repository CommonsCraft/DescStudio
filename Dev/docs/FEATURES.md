# DescStudio — Feature Ledger & Code Map

**Synced Version:** `0.3.0` (`2026-12-10`)

| Feature | Status | Version Added | Primary Code Location | 1-Line Summary |
| :--- | :--- | :--- | :--- | :--- |
| Silence-Gap Detector & Demo WAV | Shipped | `0.1.0` | `Dev/src/features/audio/silenceDetector.ts` | RMS/dBFS silence window scanner + 24s synthetic demo WAV generator |
| Inline `<video>` Frame Sync | Shipped | `0.3.0` | `Dev/src/features/editor/videoSync.ts` | Local `<video>` preview + timecode synced to waveform seek and `J/K/L` scrub |
| Auto-Backup Snapshots & Offline PWA | Shipped | `0.3.0` | `Dev/src/core/snapshots.ts` | 5-slot deduplicated `localStorage` snapshots + cache-first PWA service worker |
| Interactive Zoomed Waveform & J/K/L Scrub | Shipped | `0.2.0` | `Dev/src/features/editor/waveformView.ts` | `1x/2x/4x` canvas waveform with click-to-seek and keyboard transport scrub |
| Local Mic Capture & AD Stem WAV | Shipped | `0.2.0` | `Dev/src/features/audio/stemBuilder.ts` | In-memory mic clips + deterministic timing markers mixed into `*_ad_stem.wav` |
| AD Cue Overflow & Overlap Linter | Shipped | `0.1.0` | `Dev/src/features/cues/linter.ts` | Estimates speaking duration at WPM and checks overlaps/ranges |
| Debounced `aria-live` Status | Shipped | `0.2.0` | `Dev/src/features/editor/ariaAnnouncer.ts` | Persistent status live region with debounced metric/scrub updates |
| WebVTT / SRT / FFmpeg Exporters | Shipped | `0.1.0` | `Dev/src/features/export/vttExport.ts` | Emits WebVTT, SRT, HTML track snippet, and FFmpeg ducking command |
| Local Synthetic Speech Preview | Shipped | `0.1.0` | `Dev/src/features/tts/localSpeech.ts` | Browser Web Speech synthesis preview with graceful fallback |
| Cross-Platform Python CLI | Shipped | `0.1.0` | `Dev/cli/descstudio_cli.py` | Zero-dependency WAV scanner and strict JSON/WebVTT linter |
