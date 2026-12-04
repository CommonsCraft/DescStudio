# DescStudio — Feature Ledger & Code Map

**Synced Version:** `0.1.0` (`2026-12-04`)

| Feature | Status | Version Added | Primary Code Location | 1-Line Summary |
| :--- | :--- | :--- | :--- | :--- |
| Silence-Gap Detector & Demo WAV | Shipped | `0.1.0` | `Dev/src/features/audio/silenceDetector.ts` | RMS/dBFS silence window scanner + 24s synthetic demo WAV generator |
| AD Cue Overflow & Overlap Linter | Shipped | `0.1.0` | `Dev/src/features/cues/linter.ts` | Estimates speaking duration at WPM and checks overlaps/ranges |
| WebVTT / SRT / FFmpeg Exporters | Shipped | `0.1.0` | `Dev/src/features/export/vttExport.ts` | Emits WebVTT, SRT, HTML track snippet, and FFmpeg ducking command |
| Local Synthetic Speech Preview | Shipped | `0.1.0` | `Dev/src/features/tts/localSpeech.ts` | Browser Web Speech synthesis preview with graceful fallback |
| Cross-Platform Python CLI | Shipped | `0.1.0` | `Dev/cli/descstudio_cli.py` | Zero-dependency WAV scanner and strict JSON/WebVTT linter |
