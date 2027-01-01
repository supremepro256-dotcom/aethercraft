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

