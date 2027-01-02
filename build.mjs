#!/usr/bin/env node
// ============================================================================
// Zero-dependency bundler: builds modular src/*.js + src/styles.css into
// a single completely self-contained HTML5 WebGL2 application (dist/aethercraft.html)
// ============================================================================

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = path.dirname(new URL(import.meta.url).pathname);
const srcDir = path.join(root, 'src');
const distDir = path.join(root, 'dist');

// Ordered dependency graph so top-level declarations resolve cleanly inside a single IIFE
const jsFiles = [
  'constants.js',
  'noise.js',
  'villagers.js',
  'textures.js',
  'biomes.js',
  'structures.js',
  'world.js',
  'shaders.js',
  'renderer.js',
  'crafting.js',
  'audio.js',
  'player.js',
  'ui.js',
  'main.js',
];

function stripModuleSyntax(code) {
  // Remove single-line and multi-line import statements
  let out = code.replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '');
  // Strip `export ` prefix while keeping declarations intact
  out = out.replace(/^\s*export\s+(?=(const|let|var|function|class)\b)/gm, '');
  return out;
}

const css = fs.readFileSync(path.join(srcDir, 'styles.css'), 'utf8');
const bundledJs = jsFiles
  .map((f) => {
    const raw = fs.readFileSync(path.join(srcDir, f), 'utf8');
    return `\n// ---------------- ${f} ----------------\n` + stripModuleSyntax(raw);
  })
  .join('\n');

const buildHash = crypto
  .createHash('sha256')
  .update(css)
  .update(bundledJs)
  .digest('hex')
  .slice(0, 8);

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
  <meta name="apple-mobile-web-app-title" content="AETHERCRAFT" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="theme-color" content="#0b0e13" />
  <meta name="aethercraft-build" content="${buildHash}" />
  <title>AETHERCRAFT</title>
  <link rel="manifest" href="manifest.webmanifest" />
  <link rel="apple-touch-icon" href="apple-touch-icon.png" />
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Cpolygon points='16,2 30,9 16,16 2,9' fill='%2378c850'/%3E%3Cpolygon points='2,9 16,16 16,30 2,23' fill='%238c6239'/%3E%3Cpolygon points='30,9 16,16 16,30 30,23' fill='%23634427'/%3E%3C/svg%3E" />
  <meta name="description" content="Open-world 3D voxel sandbox with 9 sculpted biomes, procedural Villages & landmarks, branching Mineshafts, Witchwood alchemy, 7 wood types, proportional armor, and 100% offline play." />
  <style>
${css}
  </style>
</head>
<body>
  <canvas id="game-canvas"></canvas>
  <div id="boot-loader" role="status" aria-live="polite" style="position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:24px;background:radial-gradient(ellipse at 50% 34%,#182438 0%,#0d121b 55%,#070a0f 100%);color:#f0f2f5;font-family:'Inter','Segoe UI',system-ui,-apple-system,sans-serif;transition:opacity 0.36s ease;opacity:1;">
    <div class="boot-card" style="width:min(500px,100%);padding:34px 32px 28px;border-radius:16px;background:rgba(13,17,24,0.84);border:1px solid rgba(255,255,255,0.12);box-shadow:0 24px 70px rgba(0,0,0,0.62),inset 0 1px 0 rgba(255,255,255,0.07);text-align:center;">
      <div style="font-size:11px;font-weight:700;letter-spacing:0.28em;text-transform:uppercase;color:#e8b85c;margin-bottom:10px;">Open-World Voxel Sandbox</div>
      <div style="font-size:clamp(30px,5.2vw,44px);font-weight:800;letter-spacing:0.14em;line-height:1.05;color:#ffffff;text-shadow:0 6px 26px rgba(232,184,92,0.22);margin-bottom:8px;">AETHERCRAFT</div>
      <div id="boot-subtitle" style="font-size:13px;color:rgba(218,226,238,0.72);letter-spacing:0.04em;margin-bottom:24px;">Initializing PBR Voxel Engine</div>
      <div style="display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin-bottom:10px;">
        <span id="boot-stage" style="font-size:12px;font-weight:600;color:rgba(236,241,248,0.88);text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Starting engine...</span>
        <span id="boot-pct" style="font-size:18px;font-weight:800;font-variant-numeric:tabular-nums;color:#f5c969;letter-spacing:0.02em;flex-shrink:0;">0%</span>
      </div>
      <div style="width:100%;height:11px;border-radius:999px;background:rgba(255,255,255,0.08);border:1px solid rgba(255,255,255,0.12);overflow:hidden;box-shadow:inset 0 2px 6px rgba(0,0,0,0.5);">
        <div id="boot-bar-fill" style="width:0%;height:100%;border-radius:999px;background:linear-gradient(90deg,#d9932e 0%,#f5c969 55%,#7ee2a8 100%);box-shadow:0 0 16px rgba(245,201,105,0.55);transition:width 0.14s ease-out;"></div>
      </div>
      <div id="boot-tip" style="margin-top:18px;font-size:11.5px;line-height:1.5;color:rgba(195,206,222,0.62);min-height:18px;">Tip: Hold RMB to eat food, charge Crossbows, draw Bows, or throw Tridents.</div>
    </div>
  </div>
  <script>
(() => {
'use strict';
window.__AETHERCRAFT_BUILD__ = '${buildHash}';
${bundledJs}
})();
  </script>
</body>
</html>
`;

fs.mkdirSync(distDir, { recursive: true });
const outPath = path.join(distDir, 'aethercraft.html');
const indexPath = path.join(root, 'index.html');
fs.writeFileSync(outPath, html, 'utf8');
fs.writeFileSync(indexPath, html, 'utf8');

// Auto-bump Service Worker cache version so rebuilt HTML never serves stale cached code
const swPath = path.join(root, 'sw.js');
let cacheVersion = null;
if (fs.existsSync(swPath)) {
  const swSrc = fs.readFileSync(swPath, 'utf8');
  const nextCacheName = `aethercraft-v12-${buildHash}`;
  const updatedSw = swSrc.replace(
    /const\s+CACHE_NAME\s*=\s*['"][^'"]+['"]\s*;/,
    `const CACHE_NAME = '${nextCacheName}';`
  );
  if (updatedSw !== swSrc) {
    fs.writeFileSync(swPath, updatedSw, 'utf8');
  }
  cacheVersion = nextCacheName;
}

console.log(`Built ${outPath} & ${indexPath} (${(html.length / 1024).toFixed(1)} KB, hash=${buildHash}${cacheVersion ? `, sw=${cacheVersion}` : ''})`);

