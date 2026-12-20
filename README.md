<div align="center">

# BluePatterns AI — Procedural 3D WebGL Blue Valley

**Real-time procedural WebGL 2.0 wildflower valley featuring endless periodic terrain, GPU-instanced botanical ecosystems, HRTF spatial acoustics, cinematic depth-of-field bokeh, and a zero-shift (`CLS = 0`) responsive editorial UI.**

[![CI Pipeline](https://img.shields.io/badge/CI-Typecheck%20%2B%20Build%20%2B%208--Viewport%20Audit-0b2cb1?style=flat-square&logo=githubactions&logoColor=white)](.github/workflows/ci.yml)
[![Deploy Static](https://img.shields.io/badge/Deploy-GitHub%20Pages%20%7C%20Vercel-1951fc?style=flat-square&logo=vercel&logoColor=white)](.github/workflows/deploy.yml)
[![TypeScript](https://img.shields.io/badge/TypeScript-7.x%20Strict-3781fc?style=flat-square&logo=typescript&logoColor=white)](tsconfig.json)
[![Three.js](https://img.shields.io/badge/Three.js-r187%20WebGL2-03195b?style=flat-square&logo=threedotjs&logoColor=white)](package.json)
[![Playwright Verified](https://img.shields.io/badge/Playwright-8%2F8%20Viewports%20%7C%20CLS%200-6cb6fe?style=flat-square&logo=playwright&logoColor=03195b)](scripts/audit-responsive-layout.mjs)
[![Security Audited](https://img.shields.io/badge/NVIDIA%20SkillSpector-0%20Critical%2FHigh-06150c?style=flat-square)](SECURITY.md)
[![License: MIT](https://img.shields.io/badge/License-MIT-cbe9fd?style=flat-square)](LICENSE)

<br/>

![BluePatterns AI Procedural 3D Blue Valley Launch Preview](docs/assets/brag-preview.gif)

**[Launch Live Interactive Experience](https://sandeep-hipparagi.github.io/blue-ai-valley/)** · **[Watch Full 720p30 MP4 Demo](docs/assets/brag-demo.mp4)** · **[Watch VP9 WebM Demo](docs/assets/brag-demo.webm)** · **[Harness QuickStart](docs/HARNESS_QUICKSTART.md)** · **[Security Audit Report](SECURITY.md)**

</div>

---

## Visual Showcase

### Pre-Loading Curtain vs. Loaded Blue-Valley Hero (`1920×1080`)

| Pre-Loading Curtain (`?holdPreloader=1`) | Loaded Blue-Valley Experience |
| :---: | :---: |
| ![Pre-Loading 8-Petal Geometric Flower on Royal Navy](docs/assets/preloader-desktop.png) | ![Loaded BluePatterns AI 3D Blue Wildflower Valley](docs/assets/hero-desktop.png) |
| Full-screen `#03195b` isolation curtain (`z-index: 50`) centering the translucent 8-petal geometric flower with zero header/button bleed and zero scrollbar shift. | Smooth transition into the luminous procedural sky dome, distant mountain ridges, 67,800 GPU-instanced botanical meshes, floating typography, and bottom control stack. |

### Multi-Device Responsive Showcase

![Responsive Showcase across Desktop, Tablet Portrait, and Mobile Portrait](docs/assets/responsive-showcase.png)

<details>
<summary>Inspect individual responsive viewport captures (Tablet Portrait, Mobile Portrait, Mobile Landscape)</summary>

| Tablet Portrait (`768×1024`) | Mobile Portrait (`390×844`) | Mobile Landscape (`844×390`) |
| :---: | :---: | :---: |
| ![Tablet Portrait View](docs/assets/view-tablet-portrait.png) | ![Mobile Portrait View](docs/assets/view-mobile-portrait.png) | ![Mobile Landscape View](docs/assets/view-mobile-landscape.png) |

</details>

---

## How the User Interface Works

### 1. Zero-Shift Pre-Loading -> Loaded State Machine
1. **Viewport & Scrollbar Lock:** `html` and `body` lock strictly to `100svh` / `100dvh`, `overflow: hidden`, and `overscroll-behavior: none` in [index.html](index.html) and [src/styles/editorial.css](src/styles/editorial.css). Legacy SSR fallback sections (`.z-Main`, `<footer>`) are suppressed when `.FlowerValley_wrapper__2YGx1` is active so zero vertical scrollbar ever triggers a horizontal center shift (`CLS = 0`).
2. **Pre-Load Isolation (`--z-preloader: 50`):** While `.Loader_loader__iUG7H` is mounted, `.z-Header`, `#gladeye-audio-btn`, and `.FlowerValley_textContainer__PZdtA` are held at `opacity: 0; visibility: hidden; pointer-events: none` via `body:has(.Loader_loader__iUG7H)`. Only the responsive spinning 8-petal outline (`clamp(64px, 12vmin, 112px)` over opaque `#03195b`) is visible.
3. **Font & Frame Readiness Gate:** `ValleyExperience` mounts the WebGL scene beneath the curtain, triggers `callbacks.onIntroDone?.()` immediately so DOM geometry lays out in final coordinates from frame 0, then awaits `document.fonts.ready` plus `2 × requestAnimationFrame` frames before firing `callbacks.onLoaded?.()` (paused indefinitely when `?holdPreloader=1` is present for automated verification).

### 2. Deterministic Z-Index Layer Contract

| CSS Token | Layer | Purpose |
| :--- | :---: | :--- |
| `--z-canvas` | `0` | Full-bleed Three.js WebGL 2.0 canvas (`.FlowerValley_canvas___rS8E`) |
| `--z-ui-shell` | `20` | Unified 3-row UI overlay: top navigation header, hero centerpiece, and bottom action stack |
| `--z-preloader` | `50` | Opaque `#03195b` curtain hosting `.Loader_spinnerWrapper__n5mpi` |
| `--z-menu-drawer` | `80` | Full-screen Next.js interactive navigation drawer (`.z-Menu`) |

### 3. Responsive 3-Row `100dvh` & 3-Track Header Architecture
- **Outer Frame (`.FlowerValley_textContainer__PZdtA`):** `position: fixed; inset: 0;` 3-row grid (`grid-template-rows: auto 1fr auto`) with dynamic iOS/Android safe-area insets (`env(safe-area-inset-*)`).
- **3-Track Header (`.z-Header`):** `grid-template-columns: 1fr auto 1fr` guarantees mathematical horizontal centering (`<= 0.02px` delta) of the frosted-glass **Menu** pill regardless of the width difference between the left **BluePatterns AI** wordmark and right **B** mark (`favicon.ico`), keeping all items visible with `>= 44×44px` hit areas across all screen sizes.
- **Hero Centerpiece:** Transparent container (`background: transparent`) with pure `#ffffff` Epicene serif typography sized via `clamp(1.75rem, 4.6vw, 4.4rem)`, `max-width: min(92vw, 26ch)`, and subtle legibility shadow (`0 2px 22px rgba(3, 25, 91, 0.36)`). Under `@media (max-height: 500px)` (phone landscape), headline size, row spacing, and bottom control gaps compact smoothly so zero collisions occur even at `844×390`.
- **Unified Bottom Action Stack (`.FlowerValleyText_cta__3mukC`):** `ValleyExperience.bindAudioButton()` reparents `#gladeye-audio-btn` (`44×44px` circular glass toggle) directly above the **Explore our work** CTA inside a single centered flex column (`gap: clamp(10px, 1.8dvh, 18px)`). All 5 SVG waveform `<line>` bars scale around `transform-origin: center center`.

### 4. Interactive Controls & Spatial Feedback
- **Endless Spline Scroll & Touch Drag:** Vertical mouse wheel and touch-swipe gestures drive unbounded progression along `LOOP_LENGTH = 260` through seamless `4`-chunk periodic terrain and shader-wrapped flora.
- **Pointer Parallax & Cursor Wind Parting:** Pointer NDC shifts camera yaw/pitch smoothly while raycasting onto `getValleyHeight(x, z)` feeds `uPointerWorld` into the botanical wind vertex shader.
- **CTA Flight Surge:** Hovering `"Explore our work"` triggers `setHoverAnticipation(true)`; clicking fires `triggerCtaDive()` for a smooth forward acceleration impulse through the valley.
- **HRTF Spatial Audio & Reactive Motes:** Toggling `#gladeye-audio-btn` initializes Web Audio (`AudioContext`), synchronizes `AudioListener` to the camera pose per frame, modulates wind/drone/botanical `PannerNode` (`panningModel = 'HRTF'`) clusters, animates the 5 waveform bars via `AnalyserNode`, and pulses floating pollen motes with audio energy.

### 5. Master Color System & Design Tokens (`src/config/palette.ts`)

| Category | Token | Value | Role |
| :--- | :--- | :--- | :--- |
| **Sky & Atmosphere** | `PALETTE.sky.zenithDeep` | `#03195b` | Sky dome zenith, preloader backdrop, CTA text, vignette tint |
| **Sky & Atmosphere** | `PALETTE.sky.upperRoyal` | `#0b2cb1` | Upper sky band, far ridge shadows, ambient fill, lupine base |
| **Sky & Atmosphere** | `PALETTE.sky.midElectric` | `#1951fc` | Mid sky gradient and deep meadow flower petals |
| **Sky & Atmosphere** | `PALETTE.sky.lowerAzure` | `#3781fc` | Lower atmospheric scatter, mid-tone petals, front fill light |
| **Sky & Atmosphere** | `PALETTE.sky.softSky` | `#6cb6fe` | Horizon glow, `FogExp2` tint, `HemisphereLight` sky, light petals |
| **Sky & Atmosphere** | `PALETTE.sky.horizonIce` | `#cbe9fd` | Valley mist core, directional rim highlights, petal tips, pollen motes |
| **Botanical Foliage** | `foliageShadow` / `Mid` / `Highlight` | `#06150c` / `#122e19` / `#244d28` | Undergrowth meadow grass tufts and terrain base gradient |
| **UI Glassmorphism** | `glassSurface` / `glassBorder` | `rgba(11, 44, 177, 0.28)` / `rgba(203, 233, 253, 0.24)` | `Menu` pill & audio button frosted glass (`backdrop-filter: blur(14px)`) |

---

## System Architecture & Complete Codebase Reference

### Architecture & Render Pipeline

```mermaid
flowchart TD
    HTML["index.html + Next.js App Router Shell"] --> CSS["dist/editorial.css (Z-Index & 100dvh Grid Tokens)"]
    HTML --> Entry["src/main.ts (__CreateGladeyeExperience)"]
    Entry --> Exp["src/ValleyExperience.ts (Orchestrator & Adaptive Quality)"]

    Exp --> Palette["src/config/palette.ts (PALETTE & PALETTE_RGB)"]
    Exp --> Rig["src/camera/SplineCameraRig.ts (Periodic CatmullRom + Aspect FOV)"]
    Exp --> Terrain["src/terrain/ValleyTerrain.ts (LOOP_LENGTH=260, Periodic FBM)"]
    Exp --> Flora["src/flora/BotanicalScatter.ts (67,800 Instanced Meshes)"]
    Flora --> Wind["src/flora/WindShader.ts (Vertex Modulo Wrap & Wind/Cursor Waves)"]

    Exp --> Sky["src/scene/SkyDome.ts (BackSide Gradient + Clouds)"]
    Exp --> Ridges["src/scene/MountainRidges.ts (Camera-Locked Far Horizon)"]
    Exp --> Mist["src/scene/ValleyMist.ts (Procedural Valley Mist Ribbons)"]
    Exp --> Motes["src/scene/PollenMotes.ts (620 Audio-Reactive Points)"]
    Exp --> Lights["src/scene/LightingRig.ts (ACES Filmic + 4 Lights)"]

    Exp --> Audio["src/audio/SpatialValleyAudio.ts (Web Audio HRTF + AnalyserNode)"]
    Exp --> Post["src/postprocessing/ValleyPostProcessing.ts (HDR Depth Target -> Bokeh DoF -> UnrealBloom -> Vignette -> OutputPass)"]
    Rig --> Audio
    Terrain --> Flora
    Terrain --> Rig
    Terrain --> Audio
    HTML -.-> Audit["scripts/audit-responsive-layout.mjs (8-Viewport Playwright + CLS Gate)"]
```

### Repository Directory Tree

```plaintext
.
├── .github/workflows/
│   ├── ci.yml                          # Typecheck, build, hygiene, npm audit, 8-viewport Playwright CI
│   └── deploy.yml                      # Clean _site/ packaging & GitHub Pages deployment
├── _next/static/                       # Compiled Next.js App Router CSS, fonts, & chunk bundles (subpath-safe)
├── dist/
│   ├── editorial.css                   # Minified responsive UI overlay CSS (built from src/)
│   ├── valley-engine.js                # Minified IIFE Three.js WebGL engine bundle (built from src/)
│   └── valley-engine.js.map            # Source map for dist/valley-engine.js
├── docs/assets/                        # Automated screenshots & Brag Launch Video (MP4, WebM, GIF)
├── scripts/
│   ├── audit-responsive-layout.mjs     # 8-viewport Playwright geometry, CLS & console-error audit suite
│   ├── build.mjs                       # esbuild TypeScript/GLSL & CSS bundler (--watch supported)
│   └── capture-showcase.mjs            # Deterministic 30fps showcase video & multi-device screenshot tool
├── src/                                # Modular TypeScript + GLSL 3D valley, audio & UI system
├── valley/loader-blossom.png           # Transparent 8-petal geometric flower loader asset
├── favicon.ico                         # BluePatterns AI multi-size icon
├── index.html                          # Main entry shell with z-index tokens & synchronized RSC payload
├── package.json                        # Project scripts, dependencies & metadata
├── SECURITY.md                         # NVIDIA/SkillSpector, npm audit, and hygiene verification record
├── server.js                           # Zero-dependency local HTTP dev/preview server
├── tsconfig.json                       # Strict TypeScript compiler config (noEmit typecheck)
└── vercel.json                         # Static header & security config for Vercel deployments
```

### Core Modules, Data Structures, Functions & Runtime Behaviors

| File Path | Key Data Structures / Uniforms / Tokens | Core Classes & Exported Functions | Runtime Behavior & Performance Guardrails |
| :--- | :--- | :--- | :--- |
| [src/main.ts](src/main.ts) | `Window.__CreateGladeyeExperience` callback hook | Global mount factory `(container, onLoaded?, onIntroDone?) => ValleyExperience` | Exposes deterministic entry point in `<head>` synchronously before Next.js chunk hydration. |
| [src/ValleyExperience.ts](src/ValleyExperience.ts) | `GladeyeExperienceCallbacks`, `ResizeObserver`, `MutationObserver`, `window.__gladeyeDebug` | `ValleyExperience` (`applyViewportSize`, `computeTargetDpr`, `updateAdaptiveQuality`, `bindAudioButton`, `dispose`) | Coordinates scene subsystems, adaptive DPR (`<= 1.75` mobile, `<= 2` desktop), dynamic quality fallback when rolling FPS `< 45`, and UI/audio/CTA DOM bindings. |
| [src/config/palette.ts](src/config/palette.ts) | `PALETTE` hex tokens, `PALETTE_RGB` normalized `[r, g, b]` tuples | `export const PALETTE`, `export const PALETTE_RGB` | Single source of truth consumed across sky, ridge, terrain, lighting, flora, and UI styles. |
| [src/terrain/ValleyTerrain.ts](src/terrain/ValleyTerrain.ts) | `LOOP_LENGTH = 260`, `NOISE_RADIUS = 18.0`, 4 terrain chunk meshes sharing 1 periodic geometry | `simplex3D`, `fbm3D`, `fbmPeriodic`, `getValleyCenterX`, `getValleyHeight`, `getValleyNormal`, `ValleyTerrain` | Projects longitudinal `z` onto a 2D circle (`cos(theta), sin(theta)`) for strictly `C1`-periodic terrain contours; recycles 4 chunks ahead of `camZ` with zero seam. |
| [src/flora/BotanicalScatter.ts](src/flora/BotanicalScatter.ts) | `BotanicalScatterStats` (`40,000` grass tufts, `25,000` 5-petal wildflowers, `2,800` lupine spires = `67,800` instances), `aInstanceTint`, `aPhase` | `BotanicalScatter` (`setDensityScale`, `update`, `dispose`) | Scatters slope-aware Poisson/stratified drifts over `[0, LOOP_LENGTH)` aligned to terrain normals; dynamically scales active `.count` (`0.45x..1.0x`) under adaptive quality throttling. |
| [src/flora/WindShader.ts](src/flora/WindShader.ts) | `WindUniforms` (`uTime`, `uCameraZ`, `uPointerWorld`, `uPointerActive`, `uWindStrength`, `uFogColor`, `uHorizonIce`) | `createSharedWindUniforms`, `createBotanicalMaterial` | Performs GPU modulo Z-wrapping relative to `uCameraZ`, height-weighted traveling wind waves, cursor parting impulse, and subsurface petal rim glow. |
| [src/camera/SplineCameraRig.ts](src/camera/SplineCameraRig.ts) | `SplineCameraState` (`totalProgress`, `progress`, `velocity`, `speed`), `closedLateralCurve`, `closedLookCurve`, `minClearance = 3.2` | `SplineCameraRig` (`setAspect`, `setHoverAnticipation`, `triggerCtaDive`, `setProgress`, `update`, `dispose`) | Drives infinite forward/backward spline flight with damped velocity & pointer parallax; scales vertical `baseFov` (`48..70°` portrait, `43..48°` ultrawide) and guarantees terrain clearance. |
| [src/scene/SkyDome.ts](src/scene/SkyDome.ts) | `uTime`, `uCameraPos`, `uSunDir`, `uZenithDeep`..`uHorizonIce`, `THREE.BackSide` sphere | `SkyDome` (`update`, `dispose`) | Multi-stop vertical gradient sky dome with animated wispy cloud noise, subtle starfield shimmer, and Interleaved Gradient Noise (IGN) dithering to prevent banding. |
| [src/scene/MountainRidges.ts](src/scene/MountainRidges.ts) | `uLayerFactor`, `uMaxHeight`, `uShadowTint`, `uMistColor`, camera-locked horizon group | `MountainRidges` (`update`, `dispose`) | Renders 4 receding procedural ridge layers far outside the terrain loop, translating smoothly with `camera` so mountains remain majestically on the horizon. |
| [src/scene/ValleyMist.ts](src/scene/ValleyMist.ts) | Periodic translucent mist ribbons floating along `getValleyCenterX(z)` | `ValleyMist` (`update`, `dispose`) | Drifts soft horizon-ice (`#cbe9fd`) mist layers inside valley folds with camera-wrapped Z positions and distance fade. |
| [src/scene/PollenMotes.ts](src/scene/PollenMotes.ts) | `Points` (`620` particles), `aSize`, `aPhase`, `aSpeed`, `uAudioEnergy` | `PollenMotes` (`update`, `dispose`) | Renders slowly rising luminous motes wrapped around `camZ` whose scale/glow pulses gently with `SpatialValleyAudio.getEnergy()`. |
| [src/scene/LightingRig.ts](src/scene/LightingRig.ts) | `LightingRigHandles`, `ACESFilmicToneMapping` (`exposure: 1.1`), `FogExp2(#6cb6fe, 0.0052)` | `configureRendererColorAndFog`, `createLightingRig` | Establishes color management, hemisphere bounce, cool horizon rim `DirectionalLight`, lower azure fill, and royal ambient light. |
| [src/postprocessing/ValleyPostProcessing.ts](src/postprocessing/ValleyPostProcessing.ts) | `QualityTier` (`0 | 1 | 2`), HDR `WebGLRenderTarget` + `DepthTexture`, `BOKEH_DOF_SHADER`, `UnrealBloomPass` | `ValleyPostProcessing` (`getQualityTier`, `setQualityTier`, `setSize`, `render`, `dispose`) | Executes single-pass HDR render into custom golden-angle Bokeh DoF (`uSampleCount: 22/12/6`), selective horizon bloom, corner vignette/IGN grain, and `OutputPass`. |
| [src/audio/SpatialValleyAudio.ts](src/audio/SpatialValleyAudio.ts) | `BotanicalClusterNode[]` (`PannerNode` `panningModel = 'HRTF'`), `AnalyserNode`, pink-noise buffer, D Lydian chime frequencies | `SpatialValleyAudio` (`initialize`, `toggle`, `update`, `getEnergy`, `getWaveformBars`, `dispose`) | Synthesizes zero-asset procedural valley wind, sub-horizon harmonic drone, and 3D-spatialized chimes/rustles synced to camera position, orientation, and flight speed. |
| [src/styles/editorial.css](src/styles/editorial.css) | `--valley-*` palette vars, `--header-edge`, `--z-*` layers, `@media (max-height: 500px)` | CSS stylesheet compiled to `dist/editorial.css` | Implements the 3-track header grid, 3-row `100dvh` safe-area shell, centered `.audio-bar` animations, responsive loader dimensions, and `prefers-reduced-motion` support. |
| [scripts/build.mjs](scripts/build.mjs) | `jsBuildOptions`, `cssBuildOptions` (`esbuild`) | CLI build & `--watch` runner | Bundles `src/main.ts` (`dist/valley-engine.js`, IIFE ES2020 + sourcemap) and `src/styles/editorial.css` (`dist/editorial.css`). |
| [scripts/audit-responsive-layout.mjs](scripts/audit-responsive-layout.mjs) | `PROFILES` (8 device viewports from `360×740` to `2560×1080`) | `runAudit` Playwright geometry, CLS & error runner | Verifies pre-load (`?holdPreloader=1`) and loaded alignment (`<= 1.5px`), zero overflow, touch targets (`>= 44px`), `CLS < 0.01`, and zero console/WebGL errors. |
| [scripts/capture-showcase.mjs](scripts/capture-showcase.mjs) | `FRAMES_DIR`, virtual `rAF`/`performance.now` clock, FFmpeg filtergraphs | `captureScreenshots`, `captureBragVideo` | Serves repo statically, captures high-DPI device screenshots + composite banner, and encodes deterministic `30fps` H.264 MP4, VP9 WebM, and palette-optimized GIF. |
| [server.js](server.js) | `MIME_TYPES`, `PORT` (`process.env.PORT \|\| 8080`) | Standalone Node HTTP static server | Serves local assets cleanly with HTTP `206` byte-range support and `no-cache` headers for development and CI previews. |

---

## Quick User Guide

### Prerequisites
- **Node.js** `>= 20` and **npm**
- **Google Chrome / Chromium** (used automatically by Playwright verification)
- **FFmpeg** (optional; required only if re-recording showcase videos via `npm run capture:media`)

### Setup & Common Commands

```bash
# 1. Clone the repository and install dependencies
git clone <your-repo-url> bluepatterns-ai-valley
cd bluepatterns-ai-valley
npm ci

# 2. Run TypeScript check + bundle dist/valley-engine.js & dist/editorial.css
npm run build

# 3. Start the local server (default port 8080, or custom PORT=3090)
PORT=3090 npm start
```

Open `http://localhost:3090` in your browser, or run the automated quality gates in a second terminal:

```bash
# Typecheck only
npm run typecheck

# Full verification: typecheck + build + 8-viewport Playwright layout/CLS audit
npm run verify

# Re-capture all high-DPI screenshots, banner, MP4, WebM, and GIF into docs/assets/
npm run capture:media
```

### User Controls & Debug Hooks

| Input / Query Parameter | Action |
| :--- | :--- |
| **Mouse Wheel / Trackpad Scroll** | Glides smoothly forward or backward along the endless `LOOP_LENGTH = 260` valley spline |
| **Touch Drag (Mobile / Tablet)** | Swipes vertically to travel continuously down the wildflower valley corridor |
| **Pointer Move** | Shifts camera look parallax and ripples nearby flower petals along the slopes |
| **Audio Waveform Button** | Toggles real-time Web Audio API HRTF spatial valley acoustics and live bar equalizer |
| **Menu Pill (`Header`)** | Opens the full-screen Royal Navy Blue navigation drawer |
| **Explore our work (`CTA`)** | Triggers a smooth forward flight acceleration surge along the spline |
| **`?holdPreloader=1`** | Holds the opaque `#03195b` curtain and spinning 8-petal flower mounted for pre-load visual/DOM inspection |

---

## Tech Stack, Layout Audit Metrics & Security

### Languages & Technologies
- **Languages:** TypeScript, GLSL (Custom Vertex & Fragment Shaders), CSS3, HTML5, JavaScript / Node.js
- **3D & Audio Runtime:** Three.js (`^0.187.0`), EffectComposer + UnrealBloomPass + custom Bokeh DoF, Web Audio API (`PannerNode` HRTF + `AnalyserNode`)
- **Tooling & Automation:** esbuild (`^0.28.2`), Playwright (`^1.66.1`), FFmpeg, GitHub Actions

### Verified 8-Viewport Playwright Layout Audit (`node scripts/audit-responsive-layout.mjs`)

| Profile | Viewport | Status | Max Center Delta | Header Max Y Delta | CLS | Audio -> CTA Gap | Draw Calls |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Phone Small (Portrait) | `360×740` | PASS | `0 px` | `0 px` | `0` | `13.3 px` | `1` |
| Phone Standard (Portrait) | `390×844` | PASS | `0 px` | `0 px` | `0` | `15.2 px` | `1` |
| Phone Landscape | `844×390` | PASS | `0 px` | `0 px` | `0` | `8 px` | `1` |
| Tablet Portrait | `768×1024` | PASS | `0 px` | `0 px` | `0` | `18 px` | `1` |
| Tablet Landscape | `1024×768` | PASS | `0.02 px` | `0 px` | `0` | `13.8 px` | `1` |
| Laptop / Standard Desktop | `1440×900` | PASS | `0.02 px` | `0 px` | `0` | `16.2 px` | `1` |
| Full HD Desktop | `1920×1080` | PASS | `0.02 px` | `0 px` | `0` | `18 px` | `1` |
| Ultrawide Desktop | `2560×1080` | PASS | `0.02 px` | `0 px` | `0` | `18 px` | `1` |

*Every viewport passed with `0` console errors, `0` WebGL shader/runtime errors, `0 px` scrollbar width, and compliant `>= 44×44px` touch targets.*

### Security & Supply-Chain Verification
- Audited workspace source (`src/`, `scripts/`) and `package-lock.json` using **`NVIDIA/SkillSpector` `v2.14.0`** (`0` High/Critical findings; fail-closed blocking applied to bundled third-party agent skills), paired with `npm audit` (`0` vulnerabilities across 58 packages) and automated CI checks for secrets/path leaks. See [SECURITY.md](SECURITY.md) for full details.

---

## Partner Agent Harnesses & QuickStart

`blue-ai-valley` ships with [AGENTS.md](AGENTS.md), an interactive in-app **Operate with Harness** QuickStart footer/modal (`src/config/harnesses.ts` + `src/ui/HarnessPartnerOverlay.ts`), and full CLI onboarding across all **9 partner AI agent harnesses**:

| Partner Harness | Official Site / Docs | Repository | QuickStart CLI |
| :--- | :--- | :--- | :--- |
| **OpenAI Codex** | [openai.com/codex](https://openai.com/codex/) | [openai/codex](https://github.com/openai/codex) | `npm i -g @openai/codex && codex` |
| **Claude Code** | [code.claude.com](https://code.claude.com/docs/en/overview) | [anthropics/claude-code](https://github.com/anthropics/claude-code) | `curl -fsSL https://claude.ai/install.sh \| bash && claude` |
| **Google Antigravity** | [antigravity.google](https://antigravity.google/) | [Getting Started](https://antigravity.google/docs/getting-started/) | `curl -fsSL https://antigravity.google/cli/install.sh \| bash && agy` |
| **xAI Grok Harness (`Grok Build`)** | [docs.x.ai/build](https://docs.x.ai/build/overview) | [xai-org/grok-build](https://github.com/xai-org/grok-build) | `curl -fsSL https://x.ai/cli/install.sh \| bash && grok` |
| **Meta-Harness** | [arXiv:2603.28052](https://arxiv.org/abs/2603.28052) | [stanford-iris-lab/meta-harness](https://github.com/stanford-iris-lab/meta-harness) | `git clone https://github.com/stanford-iris-lab/meta-harness.git` |
| **OpenCode** | [opencode.ai](https://opencode.ai/) | [anomalyco/opencode](https://github.com/anomalyco/opencode) | `curl -fsSL https://opencode.ai/v2/install \| bash && opencode` |
| **DeepSeek Harness (`dsh`)** | [deepseek-harness.github.io](https://deepseek-harness.github.io/deepseek-harness/) | [deepseek-ai/deepseek-harness](https://github.com/deepseek-ai/deepseek-harness) | `npx @deepseek-ai/dsh web` |
| **OpenClaw** | [openclaw.ai](https://openclaw.ai/) | [openclaw/openclaw](https://github.com/openclaw/openclaw) | `git clone https://github.com/openclaw/openclaw.git` |
| **Hermes Agent** | [hermes-agent.ai](https://hermes-agent.ai/) | [nousresearch/hermes-agent](https://github.com/nousresearch/hermes-agent) | `git clone https://github.com/nousresearch/hermes-agent.git` |

<details>
<summary>Copy-pasteable Design Architecture & Operate Prompt (for any harness)</summary>

```text
You are operating inside the BluePatterns AI Interactive 3D WebGL Blue Valley repository (https://github.com/Sandeep-Hipparagi/blue-ai-valley.git).

1. Read AGENTS.md at the repository root and docs/HARNESS_QUICKSTART.md.
2. Key modules:
   - src/config/palette.ts: 6-stop atmospheric blue palette (#03195b -> #cbe9fd) & foliage greens (#06150c, #122e19, #244d28).
   - src/terrain/ValleyTerrain.ts & src/flora/BotanicalScatter.ts: periodic C1 valley heightfield (LOOP_LENGTH = 260) + 67,800 GPU-instanced meshes.
   - src/camera/SplineCameraRig.ts & src/audio/SpatialValleyAudio.ts: periodic CatmullRom spline camera & Web Audio HRTF soundscape.
   - src/styles/editorial.css, src/config/harnesses.ts & src/ui/HarnessPartnerOverlay.ts: 3-row 100dvh grid, shade-free header, 9-harness footer & QuickStart modal.
3. Verify every edit with:
   npm run typecheck && npm run build && npm run verify
```

Full per-harness setup instructions live in [docs/HARNESS_QUICKSTART.md](docs/HARNESS_QUICKSTART.md).

</details>

---

<div align="center">

Built for **BluePatterns AI** · *Intelligence for Everyone* · Licensed under the [MIT License](LICENSE)

</div>
