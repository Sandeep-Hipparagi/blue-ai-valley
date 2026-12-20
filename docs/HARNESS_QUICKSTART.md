# Partner Agent Harnesses & Design Architecture QuickStart

Launch, inspect, extend, and verify **BluePatterns AI (`blue-ai-valley`)** directly inside any of the 9 partner AI agent harnesses.

- **Repository:** `https://github.com/Sandeep-Hipparagi/blue-ai-valley`
- **Live GitHub Pages Demo:** `https://sandeep-hipparagi.github.io/blue-ai-valley/`

---

## Master Design Architecture & Operate Prompt (Copy-Paste Ready)

```text
You are operating inside the BluePatterns AI Interactive 3D WebGL Blue Valley repository (https://github.com/Sandeep-Hipparagi/blue-ai-valley.git).

## 1. Repository & Design Architecture
- Entrypoint & Bundles: index.html loads ./dist/valley-engine.js (built from src/main.ts -> src/ValleyExperience.ts) and ./dist/editorial.css (from src/styles/editorial.css) using subpath-safe relative URLs for both localhost and GitHub Pages (https://sandeep-hipparagi.github.io/blue-ai-valley/).
- Design Tokens (src/config/palette.ts): 6-stop atmospheric blue spectrum (#03195b zenithDeep -> #0b2cb1 upperRoyal -> #1951fc midElectric -> #3781fc lowerAzure -> #6cb6fe softSky -> #cbe9fd horizonIce), botanical foliage greens (#06150c, #122e19, #244d28), pure #ffffff typography, and frosted glass surfaces (rgba(11, 44, 177, 0.28), blur(14px), border rgba(203, 233, 253, 0.24)).
- 3D Endless Valley Engine: src/terrain/ValleyTerrain.ts defines a strictly periodic C1 heightfield over LOOP_LENGTH = 260 via getValleyHeight(x, z) and getValleyNormal(x, z). src/flora/BotanicalScatter.ts + src/flora/WindShader.ts render 67,800 GPU-instanced meshes (40,000 grass tufts, 25,000 5-petal wildflowers, 2,800 lupine spires) with modulo Z-wrapping, wind waves, and pointer parting.
- Camera, Acoustics & Post-Processing: src/camera/SplineCameraRig.ts drives closed periodic CatmullRom curves with aspect-adaptive FOV; src/audio/SpatialValleyAudio.ts synthesizes Web Audio API HRTF spatial wind, drone, and chime clusters; src/postprocessing/ValleyPostProcessing.ts runs HDR Bokeh DoF + UnrealBloom + IGN Vignette.
- UI Layer Contract & Partner Hub: Z-index tokens --z-canvas: 0, --z-ui-shell: 20, --z-preloader: 50, --z-menu-drawer: 80 inside a 3-row 100dvh safe-area grid, shade-free top-left "BluePatterns AI" wordmark, 1fr auto 1fr header, unified bottom stack, and 9-harness Partner QuickStart modal (src/config/harnesses.ts + src/ui/HarnessPartnerOverlay.ts) with CLS = 0.

## 2. Operate & Verification Workflow
1. Read AGENTS.md at the repository root before planning or editing.
2. Preserve zero background/box shading behind "BluePatterns AI" and the center hero headline, keep pre-load isolation intact, and avoid hardcoded local home paths or external trackers.
3. After edits, run all mandatory release verification gates:
   npm run typecheck && npm run build && npm run verify
4. Confirm 8/8 Playwright responsive viewports pass (CLS = 0, headerMaxDy = 0, 0 console/WebGL errors).
```

---

## Per-Harness Setup & Launch Reference

Clone and verify the project first:
```bash
git clone https://github.com/Sandeep-Hipparagi/blue-ai-valley.git
cd blue-ai-valley
npm ci && npm run verify
```

| Harness | Website / Docs | Repository | Install & Launch CLI |
| :--- | :--- | :--- | :--- |
| **OpenAI Codex** | [openai.com/codex](https://openai.com/codex/) | [openai/codex](https://github.com/openai/codex) | `npm i -g @openai/codex && codex` |
| **Claude Code** | [code.claude.com](https://code.claude.com/docs/en/overview) | [anthropics/claude-code](https://github.com/anthropics/claude-code) | `curl -fsSL https://claude.ai/install.sh | bash && claude` |
| **Google Antigravity** | [antigravity.google](https://antigravity.google/) | [Docs](https://antigravity.google/docs/getting-started/) | `curl -fsSL https://antigravity.google/cli/install.sh | bash && agy` |
| **xAI Grok Harness (Grok Build)** | [docs.x.ai/build](https://docs.x.ai/build/overview) | [xai-org/grok-build](https://github.com/xai-org/grok-build) | `curl -fsSL https://x.ai/cli/install.sh | bash && grok` |
| **Meta-Harness** | [arXiv:2603.28052](https://arxiv.org/abs/2603.28052) | [stanford-iris-lab/meta-harness](https://github.com/stanford-iris-lab/meta-harness) | `git clone https://github.com/stanford-iris-lab/meta-harness.git` |
| **OpenCode** | [opencode.ai](https://opencode.ai/) | [anomalyco/opencode](https://github.com/anomalyco/opencode) | `curl -fsSL https://opencode.ai/v2/install | bash && opencode` |
| **DeepSeek Harness (`dsh`)** | [deepseek-harness.github.io](https://deepseek-harness.github.io/deepseek-harness/) | [deepseek-ai/deepseek-harness](https://github.com/deepseek-ai/deepseek-harness) | `npx @deepseek-ai/dsh web` |
| **OpenClaw** | [openclaw.ai](https://openclaw.ai/) | [openclaw/openclaw](https://github.com/openclaw/openclaw) | `git clone https://github.com/openclaw/openclaw.git` |
| **Hermes Agent** | [hermes-agent.ai](https://hermes-agent.ai/) | [nousresearch/hermes-agent](https://github.com/nousresearch/hermes-agent) | `git clone https://github.com/nousresearch/hermes-agent.git` |
