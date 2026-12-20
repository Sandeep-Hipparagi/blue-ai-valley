# AGENTS.md — BluePatterns AI (`blue-ai-valley`)

Authoritative architectural & operational contract for AI agent harnesses (**OpenAI Codex**, **Claude Code**, **Google Antigravity**, **xAI Grok Harness**, **Meta-Harness**, **OpenCode**, **DeepSeek Harness**, **OpenClaw**, and **Hermes Agent**) operating inside this repository.

## 1. System Architecture & Key Entrypoints
- **Live Site & Entrypoint:** [index.html](index.html) loads `./dist/valley-engine.js` synchronously and `./dist/editorial.css` using subpath-safe relative URLs (`./_next/`, `./dist/`, `./valley/loader-blossom.png`, `./favicon.ico`) so root domains and GitHub Pages subpaths (`https://sandeep-hipparagi.github.io/blue-ai-valley/`) resolve with zero 404s.
- **Orchestrator (`src/ValleyExperience.ts`):** Initializes Three.js WebGL2 renderer (`ResizeObserver`, DPR capped `<= 1.75` mobile / `<= 2` desktop), adaptive quality scaling (`FPS < 45`), UI bindings, and interactive overlays.
- **Palette Tokens (`src/config/palette.ts`):** Single source of truth for the 6-stop blue sky spectrum (`zenithDeep: #03195b`, `upperRoyal: #0b2cb1`, `midElectric: #1951fc`, `lowerAzure: #3781fc`, `softSky: #6cb6fe`, `horizonIce: #cbe9fd`), foliage greens (`#06150c`, `#122e19`, `#244d28`), pure `#ffffff` typography, and frosted glass surfaces.
- **Endless Terrain & Flora (`src/terrain/ValleyTerrain.ts`, `src/flora/BotanicalScatter.ts`, `src/flora/WindShader.ts`):** Strictly periodic `C1` heightfield over `LOOP_LENGTH = 260` (`getValleyHeight`, `getValleyNormal`), driving `67,800` GPU-instanced botanical meshes (`40,000` grass tufts, `25,000` 5-petal wildflowers, `2,800` tall blue lupines) with vertex modulo Z-wrapping, wind waves, and cursor parting.
- **Camera, Acoustics & Post-Processing:**
  - `src/camera/SplineCameraRig.ts`: Closed periodic `CatmullRomCurve3` loop with aspect-adaptive FOV and wheel/touch/CTA motion.
  - `src/audio/SpatialValleyAudio.ts`: Procedural Web Audio API HRTF spatial wind, open-ninth drone, and harmonic chimes paired with live equalizer bars.
  - `src/postprocessing/ValleyPostProcessing.ts`: HDR render target + `DepthTexture` -> Golden-angle Bokeh DoF -> `UnrealBloomPass` -> IGN Vignette -> `OutputPass`.
- **Responsive UI & Partner QuickStart (`src/styles/editorial.css`, `src/config/harnesses.ts`, `src/ui/HarnessPartnerOverlay.ts`):**
  - Deterministic z-index layers: `--z-canvas: 0`, `--z-ui-shell: 20`, `--z-preloader: 50`, `--z-menu-drawer: 80`.
  - 3-track top header (`1fr auto 1fr`), shade-free pure white `BluePatterns AI` wordmark, 3-row `100dvh` safe-area grid, centered audio toggle + CTA + 9-harness partner strip, and `#harness-quickstart-modal`.

## 2. Hard Invariants
1. **Zero Box Artifacts:** Never add `background`, `backdrop-filter`, `box-shadow`, or `border` behind the top-left `BluePatterns AI` wordmark or the center hero headline.
2. **Pre-Load Isolation & Zero CLS:** Keep `body:has(.Loader_loader__iUG7H)` hiding all chrome, footer, and partner controls until preloader dismissal (`CLS = 0`).
3. **Zero External Trackers or Secrets:** Never commit `.env` files, analytics beacons, or local filesystem home paths.
4. **Zero Unverified Edits:** Keep `./_next/`, `./dist/`, and `./index.html` asset paths relative (`./`) for subpath compatibility.

## 3. Mandatory Verification Gates
Run these commands from the repository root before considering any change complete:
```bash
npm ci
npm run typecheck
npm run build
npm run verify
```
All 8 Playwright responsive viewports (`360x740` through `2560x1080`) MUST pass (`CLS = 0`, `headerMaxDy = 0`, zero horizontal overflow, working QuickStart modal, zero console/WebGL errors).
