# Security & Supply-Chain Policy

## Scope & Verification

This repository (**BluePatterns AI — Procedural 3D WebGL Blue Valley**) undergoes pre-release static skill scanning, dependency auditing, and repository hygiene verification prior to packaging and publishing.

## Automated Scans Conducted

### 1. NVIDIA/SkillSpector Static & Dependency Audit
- **Scanner:** [`NVIDIA/SkillSpector`](https://github.com/NVIDIA/SkillSpector) `v2.14.0` (isolated outside repository during audit; `--no-llm --format json`).
- **Workspace Source & Scripts (`./src`, `./scripts`):**
  - `src/` (15 TypeScript modules): **0 findings**, risk score `0/100`, max issue severity `NONE`.
  - `scripts/` (`build.mjs`, `audit-responsive-layout.mjs`): **0 findings**, risk score `0/100`, max issue severity `NONE`, recommendation `SAFE`.
- **NPM Lockfile Inspection (`package.json` + `package-lock.json`, `--inspect-dependencies`):**
  - Audited `58` locked entries with `0` High or Critical findings (risk score `3/100`, `5` `LOW` `SC1` semver-range notices in `package.json` mitigated by SHA-512 integrity hashes in `package-lock.json` and `npm ci` in CI).
- **Third-Party Bundled Tool Skills (`node_modules/playwright-core/lib/tools/skills`):**
  - Scanned recursively with fail-closed policy enabled. `playwright-cli` scored `95/100 (CRITICAL)` (`DO_NOT_INSTALL`), `playwright-component-testing` scored `10/100 (LOW)`, and `playwright-trace` scored `12/100 (LOW)`.
  - **Action Taken:** Fail-closed enforcement — none of the third-party agent skills are installed, imported, or executed. Browser automation uses only native Playwright Node APIs (`scripts/audit-responsive-layout.mjs`, `scripts/capture-showcase.mjs`) and FFmpeg.

### 2. Dependency Vulnerability Audit (`npm audit`)
- **Result:** `0` vulnerabilities (`0` info, `0` low, `0` moderate, `0` high, `0` critical) across `58` total dependencies (`9` prod, `50` dev, `46` optional).

### 3. Secret, Local Path & Beacon Hygiene
- **Secrets / Credentials / `.env`:** `0` `.env` files and `0` hardcoded API keys, tokens, or cloud credentials in tracked source files.
- **Local Machine Paths:** `0` hardcoded local home-directory paths (`<OS_HOME>/...` or `file://` URIs) in project source files.
- **Residual Trackers Stripped (Phase 1):** Upstream Google Tag Manager (`GTM-THRNDG7`) / `gtag/js?id=G-TM4XDY46KN` analytics tags inherited from the template HTML were identified for removal in Phase 1 so the standalone BluePatterns AI application runs without external tracking beacons.

## Reporting a Vulnerability

If you discover a security or privacy issue in this repository, please open a private security advisory via GitHub Security Advisories rather than filing a public issue with exploit details.
