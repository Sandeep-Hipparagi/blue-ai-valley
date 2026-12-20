/**
 * Partner AI Agent Harness Registry & Operate QuickStart Specifications
 * Self-contained metadata, monochrome inline SVG marks (zero external hotlinks),
 * and architecture-aware prompts for Operating BluePatterns AI (blue-ai-valley).
 */

export interface PartnerHarness {
  id: string;
  name: string;
  shortName: string;
  tagline: string;
  officialUrl: string;
  repoUrl: string;
  installCmd: string;
  launchCmd: string;
  iconSvg: string;
  operatePrompt: string;
}

const REPO_URL = 'https://github.com/Sandeep-Hipparagi/blue-ai-valley.git';
const LIVE_URL = 'https://sandeep-hipparagi.github.io/blue-ai-valley/';

function buildOperatePrompt(harnessName: string, launchCmd: string): string {
  return [
    `You are operating inside the BluePatterns AI Interactive 3D WebGL Blue Valley repository (${REPO_URL}) using ${harnessName}.`,
    ``,
    `## 1. Repository & Runtime Architecture`,
    `- Entrypoint & Bundles: index.html loads ./dist/valley-engine.js (built from src/main.ts -> src/ValleyExperience.ts) and ./dist/editorial.css (from src/styles/editorial.css) using subpath-safe relative URLs for both localhost and GitHub Pages (${LIVE_URL}).`,
    `- Design Tokens (src/config/palette.ts): 6-stop atmospheric blue spectrum (#03195b zenithDeep -> #0b2cb1 upperRoyal -> #1951fc midElectric -> #3781fc lowerAzure -> #6cb6fe softSky -> #cbe9fd horizonIce), botanical foliage greens (#06150c, #122e19, #244d28), pure #ffffff typography, and frosted glass surfaces (rgba(11, 44, 177, 0.28), blur(14px), border rgba(203, 233, 253, 0.24)).`,
    `- 3D Endless Valley Engine: src/terrain/ValleyTerrain.ts defines a strictly periodic C1 heightfield over LOOP_LENGTH = 260 via getValleyHeight(x, z) and getValleyNormal(x, z). src/flora/BotanicalScatter.ts + src/flora/WindShader.ts render 67,800 GPU-instanced meshes (40,000 grass tufts, 25,000 5-petal wildflowers, 2,800 lupine spires) with modulo Z-wrapping, wind waves, and pointer parting.`,
    `- Camera, Acoustics & Post-Processing: src/camera/SplineCameraRig.ts drives closed periodic CatmullRom curves with aspect-adaptive FOV; src/audio/SpatialValleyAudio.ts synthesizes Web Audio API HRTF spatial wind, drone, and chime clusters; src/postprocessing/ValleyPostProcessing.ts runs HDR Bokeh DoF + UnrealBloom + IGN Vignette.`,
    `- UI Layer Contract: Z-index tokens --z-canvas: 0, --z-ui-shell: 20, --z-preloader: 50, --z-menu-drawer: 80 inside a 3-row 100dvh safe-area grid and 1fr auto 1fr top header with CLS = 0.`,
    ``,
    `## 2. Operate & Verification Workflow`,
    `1. Read AGENTS.md at the repository root and launch via \`${launchCmd}\`.`,
    `2. Inspect source modules cleanly; never add hardcoded local home paths or external analytics beacons.`,
    `3. After any edit, run all mandatory release gates:`,
    `   npm run typecheck && npm run build && npm run verify`,
    `4. Confirm 8/8 Playwright responsive viewports pass (CLS = 0, 0 console/WebGL errors).`,
  ].join('\n');
}

export const PARTNER_HARNESSES: readonly PartnerHarness[] = [
  {
    id: 'codex',
    name: 'OpenAI Codex',
    shortName: 'Codex',
    tagline: 'Terminal & sandboxed cloud coding agent by OpenAI',
    officialUrl: 'https://openai.com/codex/',
    repoUrl: 'https://github.com/openai/codex',
    installCmd: 'npm i -g @openai/codex',
    launchCmd: 'codex',
    iconSvg:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2.5 20 7.1 20 16.9 12 21.5 4 16.9 4 7.1"/><circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v6.3M20 7.1l-5.2 3.1M20 16.9l-5.2-3.1M12 21.5v-6.3M4 16.9l5.2-3.1M4 7.1l5.2 3.1"/></svg>',
    operatePrompt: buildOperatePrompt('OpenAI Codex', 'codex'),
  },
  {
    id: 'claude-code',
    name: 'Claude Code',
    shortName: 'Claude Code',
    tagline: 'Agentic terminal engineering harness by Anthropic',
    officialUrl: 'https://code.claude.com/docs/en/overview',
    repoUrl: 'https://github.com/anthropics/claude-code',
    installCmd: 'curl -fsSL https://claude.ai/install.sh | bash',
    launchCmd: 'claude',
    iconSvg:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M12 2.5v19M3.8 7.2l16.4 9.6M20.2 7.2L3.8 16.8M5.8 4.4l12.4 15.2M18.2 4.4L5.8 19.6"/></svg>',
    operatePrompt: buildOperatePrompt('Claude Code', 'claude'),
  },
  {
    id: 'antigravity',
    name: 'Google Antigravity',
    shortName: 'Antigravity',
    tagline: 'Agentic IDE, browser & multi-agent orchestrator by Google',
    officialUrl: 'https://antigravity.google/',
    repoUrl: 'https://antigravity.google/docs/getting-started/',
    installCmd: 'curl -fsSL https://antigravity.google/cli/install.sh | bash',
    launchCmd: 'agy',
    iconSvg:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 19.5L12 3.5l7.5 16"/><path d="M6.8 14.8c2.6-2.8 7.8-2.8 10.4 0"/></svg>',
    operatePrompt: buildOperatePrompt('Google Antigravity', 'agy'),
  },
  {
    id: 'grok-build',
    name: 'xAI Grok Harness',
    shortName: 'Grok Build',
    tagline: 'High-speed autonomous CLI & agent harness by xAI',
    officialUrl: 'https://docs.x.ai/build/overview',
    repoUrl: 'https://github.com/xai-org/grok-build',
    installCmd: 'curl -fsSL https://x.ai/cli/install.sh | bash',
    launchCmd: 'grok',
    iconSvg:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M5.5 18.5L18.5 5.5"/><path d="M8.5 8.5l7 7"/></svg>',
    operatePrompt: buildOperatePrompt('xAI Grok Harness (Grok Build)', 'grok'),
  },
  {
    id: 'meta-harness',
    name: 'Meta-Harness',
    shortName: 'Meta-Harness',
    tagline: 'Self-optimizing outer-loop agent harness (Stanford IRIS Lab)',
    officialUrl: 'https://arxiv.org/abs/2603.28052',
    repoUrl: 'https://github.com/stanford-iris-lab/meta-harness',
    installCmd: 'git clone https://github.com/stanford-iris-lab/meta-harness.git',
    launchCmd: 'cd meta-harness && python -m meta_harness --help',
    iconSvg:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18.2 8.2c2.2 0 3.8 1.7 3.8 3.8s-1.6 3.8-3.8 3.8c-2.6 0-4.4-3.8-6.2-3.8s-3.6 3.8-6.2 3.8C3.6 15.8 2 14.1 2 12s1.6-3.8 3.8-3.8c2.6 0 4.4 3.8 6.2 3.8s3.6-3.8 6.2-3.8z"/></svg>',
    operatePrompt: buildOperatePrompt('Meta-Harness', 'python -m meta_harness'),
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    shortName: 'OpenCode',
    tagline: 'Open-source TUI & extensible terminal coding agent',
    officialUrl: 'https://opencode.ai/',
    repoUrl: 'https://github.com/anomalyco/opencode',
    installCmd: 'curl -fsSL https://opencode.ai/v2/install | bash',
    launchCmd: 'opencode',
    iconSvg:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="M8 9.5l3 2.5-3 2.5"/><path d="M13 14.5h3.5"/></svg>',
    operatePrompt: buildOperatePrompt('OpenCode', 'opencode'),
  },
  {
    id: 'deepseek-harness',
    name: 'DeepSeek Harness',
    shortName: 'dsh',
    tagline: 'Open-weights agentic coding runtime & web/CLI harness',
    officialUrl: 'https://deepseek-harness.github.io/deepseek-harness/',
    repoUrl: 'https://github.com/deepseek-ai/deepseek-harness',
    installCmd: 'npm i -g @deepseek-ai/dsh',
    launchCmd: 'npx @deepseek-ai/dsh web',
    iconSvg:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 13c2.5-4.5 6-7 10-7 4.2 0 7.2 2.4 8 6-2 3.8-5.5 6-9.5 6-3.6 0-6.5-1.9-8.5-5z"/><circle cx="14.5" cy="11" r="1.4" fill="currentColor" stroke="none"/></svg>',
    operatePrompt: buildOperatePrompt('DeepSeek Harness (dsh)', 'npx @deepseek-ai/dsh web'),
  },
  {
    id: 'openclaw',
    name: 'OpenClaw',
    shortName: 'OpenClaw',
    tagline: 'Local-first multi-channel AI agent gateway & workspace runner',
    officialUrl: 'https://openclaw.ai/',
    repoUrl: 'https://github.com/openclaw/openclaw',
    installCmd: 'git clone https://github.com/openclaw/openclaw.git',
    launchCmd: 'pnpm --dir openclaw start',
    iconSvg:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 19.5C5.5 14 7.5 8 12 3.5"/><path d="M12 20c0-5.5 1-10.5 4.5-15"/><path d="M17.5 19c1-4 .8-8.5-1.5-12"/></svg>',
    operatePrompt: buildOperatePrompt('OpenClaw', 'openclaw'),
  },
  {
    id: 'hermes-agent',
    name: 'Hermes Agent',
    shortName: 'Hermes',
    tagline: 'Autonomous research & tool-use agent by Nous Research',
    officialUrl: 'https://hermes-agent.ai/',
    repoUrl: 'https://github.com/nousresearch/hermes-agent',
    installCmd: 'git clone https://github.com/nousresearch/hermes-agent.git',
    launchCmd: 'cd hermes-agent && pip install -e . && hermes',
    iconSvg:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18"/><path d="M4 6.5c3.5 0 6 2 8 4 2-2 4.5-4 8-4"/><path d="M5.5 11.5c2.8 0 4.8 1.5 6.5 3 1.7-1.5 3.7-3 6.5-3"/><circle cx="12" cy="4" r="1.4" fill="currentColor" stroke="none"/></svg>',
    operatePrompt: buildOperatePrompt('Hermes Agent', 'hermes'),
  },
];
