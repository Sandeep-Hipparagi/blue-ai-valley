import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const BASE_URL = process.env.AUDIT_URL || 'http://localhost:3090';
const OUT_DIR = path.resolve('audit-artifacts');
fs.mkdirSync(OUT_DIR, { recursive: true });

const PROFILES = [
  { name: 'phone-small-portrait', width: 360, height: 740, isTouch: true },
  { name: 'phone-std-portrait', width: 390, height: 844, isTouch: true },
  { name: 'phone-landscape', width: 844, height: 390, isTouch: true },
  { name: 'tablet-portrait', width: 768, height: 1024, isTouch: true },
  { name: 'tablet-landscape', width: 1024, height: 768, isTouch: true },
  { name: 'laptop-desktop', width: 1440, height: 900, isTouch: false },
  { name: 'full-hd-desktop', width: 1920, height: 1080, isTouch: false },
  { name: 'ultrawide-desktop', width: 2560, height: 1080, isTouch: false },
];

function resolveBrowserExecutable() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }
  if (process.platform === 'win32' && process.env.PROGRAMFILES) {
    const winChrome = path.join(process.env.PROGRAMFILES, 'Google', 'Chrome', 'Application', 'chrome.exe');
    if (fs.existsSync(winChrome)) return winChrome;
  }
  return undefined;
}

function rectCenterX(r) {
  return r.x + r.width / 2;
}
function rectCenterY(r) {
  return r.y + r.height / 2;
}

async function settleFontsAndFrames(page) {
  await page.evaluate(
    () =>
      document.fonts.ready.then(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve))
          )
      )
  );
}

async function auditProfile(browser, profile) {
  const context = await browser.newContext({
    viewport: { width: profile.width, height: profile.height },
    hasTouch: profile.isTouch,
    deviceScaleFactor: profile.isTouch ? 2 : 1,
  });
  let page = await context.newPage();
  page.setDefaultTimeout(90000);
  page.setDefaultNavigationTimeout(90000);

  const consoleErrors = [];
  const attachErrorListeners = (targetPage) => {
    targetPage.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    targetPage.on('pageerror', (err) => consoleErrors.push(err.message));
  };
  attachErrorListeners(page);

  try {
    // -----------------------------------------------------------------------
    // 1. PRE-LOAD STATE AUDIT (?holdPreloader=1)
    // -----------------------------------------------------------------------
    await page.goto(`${BASE_URL}/?holdPreloader=1`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.Loader_spinnerWrapper__n5mpi', { timeout: 15000 });
    await settleFontsAndFrames(page);

    const preloadMetrics = await page.evaluate(() => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const scrollbarW = vw - document.documentElement.clientWidth;
      const overflowX = document.documentElement.scrollWidth > vw;
      const overflowY = document.documentElement.scrollHeight > vh;

      const loader = document.querySelector('.Loader_loader__iUG7H');
      const spinner = document.querySelector('.Loader_spinnerWrapper__n5mpi');
      const loaderRect = loader?.getBoundingClientRect() ?? null;
      const spinnerRect = spinner?.getBoundingClientRect() ?? null;

      const header = document.querySelector('.z-Header');
      const audioBtn = document.querySelector('#gladeye-audio-btn');
      const heroText = document.querySelector('.FlowerValley_textContainer__PZdtA');
      const harnessFooter = document.querySelector('#harness-partner-footer');

      const isVisible = (el) => {
        if (!el) return false;
        const st = getComputedStyle(el);
        return st.display !== 'none' && st.visibility !== 'hidden' && parseFloat(st.opacity) > 0.01;
      };

      return {
        vw,
        vh,
        scrollbarW,
        overflowX,
        overflowY,
        loaderVisible: isVisible(loader),
        loaderRect,
        spinnerRect,
        leakedHeader: isVisible(header),
        leakedAudio: isVisible(audioBtn),
        leakedHero: isVisible(heroText),
        leakedHarnessFooter: isVisible(harnessFooter),
      };
    });

    const preloadFailures = [];
    const midX = profile.width / 2;
    const midY = profile.height / 2;

    if (preloadMetrics.scrollbarW !== 0 || preloadMetrics.overflowX || preloadMetrics.overflowY) {
      preloadFailures.push(`Preload overflow/scrollbar: sw=${preloadMetrics.scrollbarW}`);
    }
    if (!preloadMetrics.loaderVisible || !preloadMetrics.spinnerRect) {
      preloadFailures.push('Preloader spinner not visible');
    } else {
      const spDx = Math.abs(rectCenterX(preloadMetrics.spinnerRect) - midX);
      const spDy = Math.abs(rectCenterY(preloadMetrics.spinnerRect) - midY);
      if (spDx > 1.5 || spDy > 1.5) {
        preloadFailures.push(`Spinner off-center: dx=${spDx.toFixed(2)}, dy=${spDy.toFixed(2)}`);
      }
    }
    if (
      preloadMetrics.leakedHeader ||
      preloadMetrics.leakedAudio ||
      preloadMetrics.leakedHero ||
      preloadMetrics.leakedHarnessFooter
    ) {
      preloadFailures.push(
        `Preload UI bleed: header=${preloadMetrics.leakedHeader} audio=${preloadMetrics.leakedAudio} hero=${preloadMetrics.leakedHero} harnessFooter=${preloadMetrics.leakedHarnessFooter}`
      );
    }

    if (preloadFailures.length > 0 || process.env.AUDIT_SCREENSHOTS === '1') {
      await page.screenshot({
        path: path.join(OUT_DIR, `${profile.name}-preload.png`),
        timeout: 90000,
      });
    }
    await page.close();

    // -----------------------------------------------------------------------
    // 2. LOADED STATE AUDIT (/) + CLS MEASUREMENT
    // -----------------------------------------------------------------------
    page = await context.newPage();
    page.setDefaultTimeout(90000);
    page.setDefaultNavigationTimeout(90000);
    attachErrorListeners(page);
    await page.addInitScript(() => {
      window.__clsTotal = 0;
      try {
        const obs = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (!entry.hadRecentInput) {
              window.__clsTotal += entry.value;
            }
          }
        });
        obs.observe({ type: 'layout-shift', buffered: true });
      } catch {}
    });

    await page.goto(`${BASE_URL}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      () =>
        Boolean(
          window.__valleySceneReady === true &&
          !document.querySelector('.Loader_loader__iUG7H') &&
          document.querySelector('#harness-partner-footer')
        ),
      { timeout: 60000 }
    );
    await settleFontsAndFrames(page);

    const loadedMetrics = await page.evaluate(() => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const scrollbarW = vw - document.documentElement.clientWidth;
      const overflowX = document.documentElement.scrollWidth > vw;
      const overflowY = document.documentElement.scrollHeight > vh;

      const box = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom };
      };

      const homeLinkEl = document.querySelector('[aria-label="Home"]');
      const homeTextEl = document.querySelector('[aria-label="Home"] text');
      const homeColEl = document.querySelector('.z-Header > div > div:nth-child(1)');
      const wordmarkStyles = [homeColEl, homeLinkEl, homeTextEl].map((el) => {
        if (!el) return null;
        const cs = getComputedStyle(el);
        return {
          bg: cs.backgroundColor,
          backdrop: cs.backdropFilter,
          boxShadow: cs.boxShadow,
          textShadow: cs.textShadow,
        };
      });

      const homeLink = box('[aria-label="Home"]');
      const menuBtn = box('.Header_button__qn2Wj');
      const aboutLink = box('[aria-label="About"]');
      const headerBar = box('.z-Header > div');
      const heroH2 = box('.FlowerValley_textContainer__PZdtA .t-hero');
      const heroInner = box('.FlowerValley_textContainer__PZdtA .t-hero > div > div');
      const audioBtn = box('#gladeye-audio-btn');
      const audioSvg = box('#gladeye-audio-btn .audio-equalizer-svg');
      const ctaBtn = box('.FlowerValleyText_cta__3mukC .Button_filled__HP3yZ');
      const harnessFooter = box('#harness-partner-footer');
      const harnessButtons = document.querySelectorAll('#harness-partner-footer [data-harness-id]').length;
      const bottomStack = box('.FlowerValleyText_cta__3mukC');
      const canvas = box('.FlowerValley_canvas___rS8E canvas');

      const cls = typeof window.__clsTotal === 'number' ? window.__clsTotal : 0;
      const debugMetrics = window.__gladeyeDebug?.getMetrics ? window.__gladeyeDebug.getMetrics() : null;

      return {
        vw,
        vh,
        scrollbarW,
        overflowX,
        overflowY,
        wordmarkStyles,
        homeLink,
        menuBtn,
        aboutLink,
        headerBar,
        heroH2,
        heroInner,
        audioBtn,
        audioSvg,
        ctaBtn,
        harnessFooter,
        harnessButtons,
        bottomStack,
        canvas,
        cls,
        debugMetrics,
      };
    });

    // Assertions
    const failures = [...preloadFailures];

    if (loadedMetrics.scrollbarW !== 0 || loadedMetrics.overflowX || loadedMetrics.overflowY) {
      failures.push(`Loaded overflow/scrollbar: sw=${loadedMetrics.scrollbarW}`);
    }
    if (loadedMetrics.cls >= 0.01) {
      failures.push(`CLS too high: ${loadedMetrics.cls.toFixed(4)}`);
    }

    const menuDx = Math.abs(rectCenterX(loadedMetrics.menuBtn) - midX);
    const heroDx = Math.abs(rectCenterX(loadedMetrics.heroInner) - midX);
    const audioDx = Math.abs(rectCenterX(loadedMetrics.audioBtn) - midX);
    const ctaDx = Math.abs(rectCenterX(loadedMetrics.ctaBtn) - midX);
    const maxCenterDelta = Math.max(menuDx, heroDx, audioDx, ctaDx);
    if (maxCenterDelta > 1.5) {
      failures.push(`Center alignment delta=${maxCenterDelta.toFixed(2)}px (menu=${menuDx.toFixed(2)}, hero=${heroDx.toFixed(2)}, audio=${audioDx.toFixed(2)}, cta=${ctaDx.toFixed(2)})`);
    }

    // Header vertical alignment & horizontal non-overlap
    const hY1 = rectCenterY(loadedMetrics.homeLink);
    const hY2 = rectCenterY(loadedMetrics.menuBtn);
    const hY3 = rectCenterY(loadedMetrics.aboutLink);
    const headerMaxDy = Math.max(Math.abs(hY1 - hY2), Math.abs(hY2 - hY3), Math.abs(hY1 - hY3));
    if (headerMaxDy > 2.0) {
      failures.push(`Header Y misalignment: maxDy=${headerMaxDy.toFixed(2)}px`);
    }
    if (loadedMetrics.homeLink.right + 8 > loadedMetrics.menuBtn.x) {
      failures.push(`Header left-center collision: gap=${(loadedMetrics.menuBtn.x - loadedMetrics.homeLink.right).toFixed(1)}px`);
    }
    if (loadedMetrics.menuBtn.right + 8 > loadedMetrics.aboutLink.x) {
      failures.push(`Header center-right collision: gap=${(loadedMetrics.aboutLink.x - loadedMetrics.menuBtn.right).toFixed(1)}px`);
    }

    // Vertical row separation
    if (loadedMetrics.headerBar.bottom + 12 > loadedMetrics.heroInner.y) {
      failures.push(`Header-Hero vertical gap too small: ${(loadedMetrics.heroInner.y - loadedMetrics.headerBar.bottom).toFixed(1)}px`);
    }
    if (loadedMetrics.heroInner.bottom + 12 > loadedMetrics.bottomStack.y) {
      failures.push(`Hero-Bottom vertical gap too small: ${(loadedMetrics.bottomStack.y - loadedMetrics.heroInner.bottom).toFixed(1)}px`);
    }
    if (loadedMetrics.audioBtn.bottom + 6 > loadedMetrics.ctaBtn.y) {
      failures.push(`Audio-CTA overlap/gap too small: ${(loadedMetrics.ctaBtn.y - loadedMetrics.audioBtn.bottom).toFixed(1)}px`);
    }
    if (loadedMetrics.bottomStack.bottom > profile.height - 8) {
      failures.push(`Bottom stack clipped: bottom=${loadedMetrics.bottomStack.bottom.toFixed(1)} > ${profile.height - 8}`);
    }

    // Waveform SVG centered inside audio button
    const svgDx = Math.abs(rectCenterX(loadedMetrics.audioSvg) - rectCenterX(loadedMetrics.audioBtn));
    const svgDy = Math.abs(rectCenterY(loadedMetrics.audioSvg) - rectCenterY(loadedMetrics.audioBtn));
    if (svgDx > 1.5 || svgDy > 1.5) {
      failures.push(`Audio SVG off-center: dx=${svgDx.toFixed(2)}, dy=${svgDy.toFixed(2)}`);
    }

    // Touch target check on touch profiles
    if (profile.isTouch) {
      for (const [label, b] of [
        ['Menu', loadedMetrics.menuBtn],
        ['About', loadedMetrics.aboutLink],
        ['Audio', loadedMetrics.audioBtn],
        ['CTA', loadedMetrics.ctaBtn],
      ]) {
        if (b.width < 44 || b.height < 44) {
          failures.push(`${label} touch target < 44px: ${b.width.toFixed(1)}x${b.height.toFixed(1)}`);
        }
      }
    }

    // Wordmark transparency / zero shading checks
    for (const [idx, st] of (loadedMetrics.wordmarkStyles || []).entries()) {
      if (!st) {
        failures.push(`Wordmark element missing at index ${idx}`);
      } else if (
        st.bg !== 'rgba(0, 0, 0, 0)' ||
        st.backdrop !== 'none' ||
        st.boxShadow !== 'none' ||
        st.textShadow !== 'none'
      ) {
        failures.push(
          `Wordmark shade detected[${idx}]: bg=${st.bg} backdrop=${st.backdrop} box=${st.boxShadow} text=${st.textShadow}`
        );
      }
    }

    // Partner harness footer checks
    if (!loadedMetrics.harnessFooter || loadedMetrics.harnessButtons !== 9) {
      failures.push(`Harness footer invalid: buttons=${loadedMetrics.harnessButtons}`);
    } else {
      if (loadedMetrics.ctaBtn.bottom + 2 > loadedMetrics.harnessFooter.y) {
        failures.push(
          `CTA-Harness footer overlap: gap=${(loadedMetrics.harnessFooter.y - loadedMetrics.ctaBtn.bottom).toFixed(1)}px`
        );
      }
      if (loadedMetrics.harnessFooter.bottom > profile.height - 6) {
        failures.push(
          `Harness footer clipped: bottom=${loadedMetrics.harnessFooter.bottom.toFixed(1)} > ${profile.height - 6}`
        );
      }
    }

    // Interactive QuickStart modal flow verification (open -> tab switch -> prompt/copy -> Esc close)
    if (profile.name === 'laptop-desktop') {
      await page.click('#harness-partner-footer [data-harness-id="antigravity"]');
      await page.waitForSelector('#harness-quickstart-modal.is-open', { timeout: 5000 });
      const modalState = await page.evaluate(() => {
        const modal = document.querySelector('#harness-quickstart-modal');
        const extLinks = modal?.querySelectorAll('a[href^="https://"]').length ?? 0;
        const promptText = modal?.querySelector('.harness-prompt-block')?.textContent ?? '';
        const copyBtn = modal?.querySelector('[data-copy-kind="prompt"]');
        return {
          open: Boolean(modal && !modal.hasAttribute('hidden')),
          extLinks,
          hasPalettePrompt: promptText.includes('#03195b') && promptText.includes('npm run verify'),
          hasCopyBtn: Boolean(copyBtn),
        };
      });
      if (!modalState.open || modalState.extLinks < 2 || !modalState.hasPalettePrompt || !modalState.hasCopyBtn) {
        failures.push(`QuickStart modal check failed: ${JSON.stringify(modalState)}`);
      }
      await page.click('#harness-quickstart-modal [data-harness-tab="codex"]');
      await page.click('#harness-quickstart-modal [data-copy-kind="prompt"]');
      await page.keyboard.press('Escape');
      const modalClosed = await page.evaluate(() =>
        Boolean(document.querySelector('#harness-quickstart-modal')?.hasAttribute('hidden'))
      );
      if (!modalClosed) {
        failures.push('QuickStart modal did not close on Escape');
      }
    }

    if (consoleErrors.length > 0) {
      failures.push(`Console errors: ${consoleErrors.join(' | ')}`);
    }

    if (failures.length > 0 || process.env.AUDIT_SCREENSHOTS === '1') {
      await page.screenshot({
        path: path.join(OUT_DIR, `${profile.name}-loaded.png`),
        timeout: 60000,
      });
    }

    return {
      profile: profile.name,
      viewport: `${profile.width}x${profile.height}`,
      pass: failures.length === 0,
      maxCenterDelta: Number(maxCenterDelta.toFixed(2)),
      headerMaxDy: Number(headerMaxDy.toFixed(2)),
      cls: Number(loadedMetrics.cls.toFixed(4)),
      audioToCtaGap: Number((loadedMetrics.ctaBtn.y - loadedMetrics.audioBtn.bottom).toFixed(1)),
      fps: loadedMetrics.debugMetrics?.fps ?? null,
      drawCalls: loadedMetrics.debugMetrics?.drawCalls ?? null,
      failures,
    };
  } finally {
    await context.close();
  }
}

async function runAudit() {
  const executablePath = resolveBrowserExecutable();
  const launchArgs = ['--headless=new', '--enable-webgl', '--ignore-gpu-blocklist'];
  if (!executablePath) {
    launchArgs.push('--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader');
  }

  const concurrency = Math.max(1, Math.min(4, Number(process.env.AUDIT_CONCURRENCY) || 2));
  const results = new Array(PROFILES.length);
  let nextIdx = 0;

  async function worker() {
    const browser = await chromium.launch({
      executablePath,
      headless: true,
      args: launchArgs,
    });
    try {
      while (nextIdx < PROFILES.length) {
        const idx = nextIdx++;
        results[idx] = await auditProfile(browser, PROFILES[idx]);
      }
    } finally {
      await browser.close();
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));

  const allPassed = results.every((r) => r.pass);
  console.log(JSON.stringify({ allPassed, results }, null, 2));
  if (!allPassed) process.exit(1);
}

runAudit().catch((err) => {
  console.error(err);
  process.exit(1);
});
