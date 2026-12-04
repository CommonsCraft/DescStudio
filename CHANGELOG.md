# Changelog

All notable changes to DescStudio are documented in this file.

## [Unreleased]

## [0.1.0] - 2026-12-04

### Added
- Deterministic RMS/dBFS silence-gap scanner for local Web Audio decoding plus a 24s synthetic demo WAV generator.
- Interactive Audio Description timeline and cue editor with speaking-duration estimation, overlap/overflow linting, and synthetic Web Speech preview.
- Offline WebVTT (`kind="descriptions"`), SRT, and `.descstudio.json` import/export plus local FFmpeg sidechain-ducking command generator.
- Zero-dependency Python 3.12+ CLI (`Dev/cli/descstudio_cli.py`) for PCM WAV gap scanning and strict project linting.
