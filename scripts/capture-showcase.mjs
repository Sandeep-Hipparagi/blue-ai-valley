import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT_DIR = process.cwd();
const ASSETS_DIR = path.join(ROOT_DIR, 'docs', 'assets');
const FRAMES_DIR = path.join(ASSETS_DIR, '.tmp-frames');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon',
};

function resolveChromeExecutable() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }
  if (process.platform === 'win32' && process.env.PROGRAMFILES) {
    const winChrome = path.join(process.env.PROGRAMFILES, 'Google', 'Chrome', 'Application', 'chrome.exe');
    if (fs.existsSync(winChrome)) return winChrome;
  }
  return undefined;
}

function startStaticServer() {
  const server = http.createServer((req, res) => {
    let reqPath = decodeURI((req.url || '/').split('?')[0]);
    if (reqPath === '/' || reqPath === '') reqPath = '/index.html';
    const filePath = path.join(ROOT_DIR, reqPath);
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
      });
      fs.createReadStream(filePath).pipe(res);
    } else {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('404 Not Found: ' + reqPath);
    }
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function runFfmpeg(args) {
  execFileSync('ffmpeg', args, { stdio: 'inherit' });
}

async function captureScreenshots(browser, baseUrl) {
  const shots = [
    {
      name: 'preloader-desktop.png',
      url: `${baseUrl}/?holdPreloader=1`,
      viewport: { width: 1920, height: 1080 },
      scale: 1,
      touch: false,
      waitMs: 1100,
    },
    {
      name: 'hero-desktop.png',
      url: `${baseUrl}/`,
      viewport: { width: 1920, height: 1080 },
      scale: 1,
      touch: false,
      waitMs: 2200,
    },
    {
      name: 'view-tablet-portrait.png',
      url: `${baseUrl}/`,
      viewport: { width: 768, height: 1024 },
      scale: 2,
      touch: true,
      waitMs: 2200,
    },
    {
      name: 'view-mobile-portrait.png',
      url: `${baseUrl}/`,
      viewport: { width: 390, height: 844 },
      scale: 2,
      touch: true,
      waitMs: 2200,
    },
    {
      name: 'view-mobile-landscape.png',
      url: `${baseUrl}/`,
      viewport: { width: 844, height: 390 },
      scale: 2,
      touch: true,
      waitMs: 2200,
    },
  ];

  for (const shot of shots) {
    const context = await browser.newContext({
      viewport: shot.viewport,
      hasTouch: shot.touch,
      deviceScaleFactor: shot.scale,
    });
    const page = await context.newPage();
    await page.goto(shot.url, { waitUntil: 'domcontentloaded' });
    if (shot.url.includes('holdPreloader=1')) {
      await page.waitForSelector('.Loader_spinnerWrapper__n5mpi', { timeout: 15000 });
    } else {
      await page.waitForFunction(
        () => Boolean(document.querySelector('.FlowerValley_textContainer__PZdtA h2') && !document.querySelector('.Loader_loader__iUG7H')),
        { timeout: 25000 }
      );
    }
    await page.waitForTimeout(shot.waitMs);
    const outPath = path.join(ASSETS_DIR, shot.name);
    await page.screenshot({ path: outPath });
    console.log(`Captured ${shot.name}`);
    await context.close();
  }

  // Generate clean side-by-side responsive banner on #03195b
  runFfmpeg([
    '-y',
    '-i', path.join(ASSETS_DIR, 'hero-desktop.png'),
    '-i', path.join(ASSETS_DIR, 'view-tablet-portrait.png'),
    '-i', path.join(ASSETS_DIR, 'view-mobile-portrait.png'),
    '-filter_complex',
    [
      'color=c=#03195b:s=1920x920[bg]',
      '[0:v]scale=1060:596,pad=1068:604:4:4:#6cb6fe@0.45[desk]',
      '[1:v]scale=420:560,pad=428:568:4:4:#6cb6fe@0.45[tab]',
      '[2:v]scale=260:562,pad=268:570:4:4:#6cb6fe@0.45[mob]',
      '[bg][desk]overlay=48:158[b1]',
      '[b1][tab]overlay=1154:176[b2]',
      '[b2][mob]overlay=1616:175',
    ].join(';'),
    '-frames:v', '1',
    '-update', '1',
    path.join(ASSETS_DIR, 'responsive-showcase.png'),
  ]);
  console.log('Generated responsive-showcase.png');
}

async function captureBragVideo(browser, baseUrl) {
  fs.rmSync(FRAMES_DIR, { recursive: true, force: true });
  fs.mkdirSync(FRAMES_DIR, { recursive: true });

  const FPS = 30;
  const DT_MS = 1000 / FPS;
  const TOTAL_FRAMES = 420; // 14.0 seconds @ 30 FPS

  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  // Deterministic virtual WebGL clock so Three.js & Framer Motion step cleanly at exact 30 FPS
  await page.addInitScript(() => {
    let virtualNow = 1000;
    let rafId = 0;
    const rafQueue = new Map();

    performance.now = () => virtualNow;
    Date.now = () => Math.floor(1797790000000 + virtualNow);

    window.requestAnimationFrame = (cb) => {
      const id = ++rafId;
      rafQueue.set(id, cb);
      return id;
    };
    window.cancelAnimationFrame = (id) => {
      rafQueue.delete(id);
    };

    window.__advanceShowcaseFrame = (dtMs) => {
      virtualNow += dtMs;
      const pending = Array.from(rafQueue.entries());
      rafQueue.clear();
      for (const [, cb] of pending) {
        try {
          cb(virtualNow);
        } catch {}
      }
    };
  });

  await page.goto(`${baseUrl}/`, { waitUntil: 'domcontentloaded' });

  // Pump virtual frames until native loader exits and full UI shell + WebGL scene are ready
  for (let i = 0; i < 180; i++) {
    await page.evaluate((dt) => window.__advanceShowcaseFrame(dt), DT_MS);
    await page.waitForTimeout(10);
    const ready = await page.evaluate(() =>
      Boolean(
        window.__valleySceneReady &&
        document.querySelector('.FlowerValley_textContainer__PZdtA h2') &&
        document.querySelector('#gladeye-audio-btn') &&
        !document.querySelector('.Loader_loader__iUG7H')
      )
    );
    if (ready) break;
  }

  // Mount deterministic showcase curtain matching production .Loader_loader__iUG7H for frames 0..69
  await page.evaluate(() => {
    const curtain = document.createElement('div');
    curtain.id = 'showcase-curtain';
    curtain.style.cssText =
      'position:fixed;inset:0;z-index:9999;background:#03195b;display:grid;place-items:center;pointer-events:none;opacity:1;';
    const spinner = document.createElement('div');
    spinner.id = 'showcase-spinner';
    spinner.style.cssText =
      'width:clamp(64px,12vmin,112px);height:clamp(64px,12vmin,112px);display:grid;place-items:center;transform-origin:center center;';
    const img = document.createElement('img');
    img.src = './valley/loader-blossom.png';
    img.alt = '';
    img.style.cssText = 'width:100%;height:100%;object-fit:contain;opacity:0.42;';
    spinner.appendChild(img);
    curtain.appendChild(spinner);
    document.body.appendChild(curtain);
  });

  let audioActivated = false;

  for (let f = 0; f < TOTAL_FRAMES; f++) {
    // 0..1.6s: spin 8-petal flower smoothly; 1.6s..2.35s: smooth cubic fade into blue valley
    if (f <= 70) {
      await page.evaluate((frame) => {
        const curtain = document.getElementById('showcase-curtain');
        const spinner = document.getElementById('showcase-spinner');
        if (spinner) {
          spinner.style.transform = `rotate(${(frame * 3.2).toFixed(2)}deg)`;
        }
        if (curtain) {
          if (frame < 48) {
            curtain.style.opacity = '1';
          } else if (frame < 70) {
            const p = (frame - 48) / 22;
            const eased = 1 - Math.pow(p, 2.2);
            curtain.style.opacity = Math.max(0, eased).toFixed(3);
          } else {
            curtain.remove();
          }
        }
      }, f);
    }

    // 2.5s..8.5s (frames 75..254): continuous scroll/glide forward along endless valley loop
    if (f >= 75 && f < 255) {
      await page.evaluate(() => {
        window.dispatchEvent(new WheelEvent('wheel', { deltaY: 85, bubbles: true, cancelable: true }));
      });
    }

    // 8.5s..12.5s (frames 255..374): subtle pointer parallax sweep, Menu hover, audio waveform toggle, CTA highlight
    if (f >= 255 && f < 315) {
      const t = (f - 255) / 60;
      const mx = 640 + Math.sin(t * Math.PI * 2) * 320;
      const my = 360 - Math.cos(t * Math.PI) * 140;
      await page.mouse.move(mx, my);
    } else if (f >= 315 && f < 342) {
      const box = await page.locator('.Header_button__qn2Wj').boundingBox();
      if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    } else if (f === 342 && !audioActivated) {
      audioActivated = true;
      await page.locator('#gladeye-audio-btn').click();
    } else if (f >= 346 && f < 375) {
      const cta = page.locator('.FlowerValleyText_cta__3mukC .Button_filled__HP3yZ');
      const box = await cta.boundingBox();
      if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    } else if (f === 375) {
      await page.mouse.move(640, 260);
    }

    await page.evaluate((dt) => window.__advanceShowcaseFrame(dt), DT_MS);
    await page.waitForTimeout(15);

    const frameName = `frame_${String(f).padStart(4, '0')}.png`;
    await page.screenshot({ path: path.join(FRAMES_DIR, frameName) });
    if (f % 60 === 0) console.log(`Recorded frame ${f}/${TOTAL_FRAMES}`);
  }

  await context.close();

  const framePattern = path.join(FRAMES_DIR, 'frame_%04d.png');

  // MP4 (H.264, universal compatibility, < 8MB)
  runFfmpeg([
    '-y', '-framerate', String(FPS), '-i', framePattern,
    '-c:v', 'libx264', '-preset', 'slow', '-b:v', '3200k', '-maxrate', '3800k', '-bufsize', '6400k', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
    path.join(ASSETS_DIR, 'brag-demo.mp4'),
  ]);

  // WebM (Two-pass VP9, web-native, < 6MB)
  const vp9Log = path.join(ASSETS_DIR, '.tmp-vp9');
  runFfmpeg([
    '-y', '-framerate', String(FPS), '-i', framePattern,
    '-c:v', 'libvpx-vp9', '-b:v', '2000k', '-pass', '1', '-passlogfile', vp9Log, '-an', '-f', 'null', process.platform === 'win32' ? 'NUL' : '/dev/null',
  ]);
  runFfmpeg([
    '-y', '-framerate', String(FPS), '-i', framePattern,
    '-c:v', 'libvpx-vp9', '-b:v', '2000k', '-pass', '2', '-passlogfile', vp9Log, '-deadline', 'good', '-cpu-used', '2', '-row-mt', '1', '-pix_fmt', 'yuv420p',
    path.join(ASSETS_DIR, 'brag-demo.webm'),
  ]);
  for (const f of fs.readdirSync(ASSETS_DIR)) {
    if (f.startsWith('.tmp-vp9')) fs.rmSync(path.join(ASSETS_DIR, f), { force: true });
  }

  // GIF preview (420px wide, 8fps, palette-optimized, < 4MB)
  runFfmpeg([
    '-y', '-framerate', String(FPS), '-i', framePattern,
    '-vf', 'fps=8,scale=420:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=36:stats_mode=diff[p];[s1][p]paletteuse=dither=none',
    path.join(ASSETS_DIR, 'brag-preview.gif'),
  ]);

  fs.rmSync(FRAMES_DIR, { recursive: true, force: true });
}

async function main() {
  fs.mkdirSync(ASSETS_DIR, { recursive: true });
  const { server, baseUrl } = await startStaticServer();
  const browser = await chromium.launch({
    executablePath: resolveChromeExecutable(),
    headless: true,
    args: ['--headless=new', '--use-gl=angle', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
  });

  try {
    await captureScreenshots(browser, baseUrl);
    await captureBragVideo(browser, baseUrl);
  } finally {
    await browser.close();
    server.close();
  }

  for (const file of [
    'preloader-desktop.png',
    'hero-desktop.png',
    'view-tablet-portrait.png',
    'view-mobile-portrait.png',
    'view-mobile-landscape.png',
    'responsive-showcase.png',
    'brag-demo.mp4',
    'brag-demo.webm',
    'brag-preview.gif',
  ]) {
    const p = path.join(ASSETS_DIR, file);
    const mb = (fs.statSync(p).size / (1024 * 1024)).toFixed(2);
    console.log(`${file}: ${mb} MB`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
