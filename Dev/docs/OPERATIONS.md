# DescStudio — Operations & Verification Runbook

- **Unit Tests & Typecheck:** `pnpm --dir Dev test && pnpm --dir Dev typecheck && pnpm --dir Dev format:check`
- **Production Bundle:** `pnpm --dir Dev build` (outputs to `Dev/dist/`)
- **Live Browser + CLI E2E:** `python Dev/tests/stage2_live_e2e.py`
- **Python CLI Tests:** `python Dev/cli/test_descstudio_cli.py -v`
