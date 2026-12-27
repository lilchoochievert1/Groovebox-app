#!/usr/bin/env node
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

let failures = 0;

function pass(label, detail = '') {
  const suffix = detail ? ` (${detail})` : '';
  console.log(`PASS  ${label}${suffix}`);
}

function fail(label, detail = '') {
  failures += 1;
  const suffix = detail ? `: ${detail}` : '';
  console.error(`FAIL  ${label}${suffix}`);
}

function runCheck(label, fn) {
  try {
    const detail = fn();
    pass(label, typeof detail === 'string' ? detail : '');
  } catch (err) {
    fail(label, err instanceof Error ? err.message : String(err));
  }
}

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full));
    } else if (entry.isFile()) {
      results.push(full);
    }
  }
  return results;
}

function toPosixRel(absPath) {
  return path.relative(ROOT, absPath).split(path.sep).join('/');
}

function checkInlineScripts(relPath) {
  const absPath = path.join(ROOT, relPath);
  if (!fs.existsSync(absPath)) {
    throw new Error(`${relPath} does not exist`);
  }
  const html = fs.readFileSync(absPath, 'utf8');
  const scriptRe = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let match;
  let inlineCount = 0;

  while ((match = scriptRe.exec(html)) !== null) {
    const attrs = match[1] || '';
    const body = match[2] || '';
    if (/\bsrc\s*=/i.test(attrs)) continue;

    const typeMatch = attrs.match(/\btype\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    if (typeMatch) {
      const mime = (typeMatch[1] || typeMatch[2] || typeMatch[3] || '').toLowerCase();
      if (
        mime &&
        mime !== 'text/javascript' &&
        mime !== 'application/javascript' &&
        mime !== 'module'
      ) {
        continue;
      }
    }

    inlineCount += 1;
    const prefix = html.slice(0, match.index);
    const startLine = prefix.split('\n').length;
    try {
      new vm.Script(body, {
        filename: `${relPath}#script-${inlineCount}`,
        lineOffset: startLine - 1,
      });
    } catch (err) {
      throw new Error(
        `syntax error in ${relPath} inline <script> #${inlineCount} (starts at line ${startLine}): ${err.message}`
      );
    }
  }

  if (inlineCount === 0) {
    throw new Error(`no inline <script> blocks found in ${relPath}`);
  }
  return `${inlineCount} inline <script> block${inlineCount === 1 ? '' : 's'}`;
}

function nodeSyntaxCheck(relPath) {
  const absPath = path.join(ROOT, relPath);
  if (!fs.existsSync(absPath)) {
    throw new Error(`${relPath} does not exist`);
  }
  try {
    execFileSync(process.execPath, ['--check', absPath], {
      cwd: ROOT,
      stdio: 'pipe',
      encoding: 'utf8',
    });
  } catch (err) {
    const stderr = (err.stderr || err.message || '').trim();
    throw new Error(`${relPath} failed syntax check:\n${stderr}`);
  }
}

// 1. Inline <script> syntax in index.html and menu-lab.html
runCheck('Inline <script> syntax: index.html', () => checkInlineScripts('index.html'));

// 2. Syntax of sw.js, gb-wasm.js, and scripts/*.mjs
runCheck('JS syntax: sw.js', () => {
  nodeSyntaxCheck('sw.js');
});

runCheck('JS syntax: root gb-*.js modules', () => {
  const mods = fs.readdirSync(ROOT).filter((f) => /^gb-.*\.js$/.test(f)).sort();
  if (mods.length === 0) throw new Error('no gb-*.js modules found');
  for (const m of mods) nodeSyntaxCheck(m);
});

runCheck('JS syntax: scripts/*.mjs', () => {
  const scriptsDir = path.join(ROOT, 'scripts');
  const scriptFiles = fs
    .readdirSync(scriptsDir, { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.endsWith('.mjs'))
    .map((d) => `scripts/${d.name}`)
    .sort();
  if (scriptFiles.length === 0) {
    throw new Error('no scripts/*.mjs files found');
  }
  for (const rel of scriptFiles) {
    nodeSyntaxCheck(rel);
  }
  return `${scriptFiles.length} file${scriptFiles.length === 1 ? '' : 's'}`;
});

// 3. gb-wasm.js externalization guard
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const swJs = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');

runCheck('gb-wasm.js externalization guard', () => {
  const wasmPath = path.join(ROOT, 'gb-wasm.js');
  if (!fs.existsSync(wasmPath)) {
    throw new Error('gb-wasm.js is missing');
  }
  const stat = fs.statSync(wasmPath);
  if (stat.size === 0) {
    throw new Error('gb-wasm.js is empty');
  }
  if (!/<script\b[^>]*\bsrc\s*=\s*["'](?:\.\/)?gb-wasm\.js["'][^>]*>\s*<\/script>/i.test(indexHtml)) {
    throw new Error('index.html does not load <script src="gb-wasm.js"></script>');
  }
  if (/\b(?:const|let|var)\s+GB_WASM\b/.test(indexHtml)) {
    throw new Error('GB_WASM must stay externalized in gb-wasm.js, not declared in index.html');
  }
  if (/data:application\/wasm;base64,/i.test(indexHtml)) {
    throw new Error('found inlined base64 WASM data URI in index.html');
  }
  return `${(stat.size / (1024 * 1024)).toFixed(2)} MB externalized`;
});

// 4. GB_VERSION in index.html <-> CACHE in sw.js sync
runCheck('Version sync: index.html GB_VERSION <-> sw.js CACHE', () => {
  const verMatch = indexHtml.match(/\bconst\s+GB_VERSION\s*=\s*(['"])([^'"]+)\1/);
  if (!verMatch) {
    throw new Error('could not find `const GB_VERSION = "..."` in index.html');
  }
  const cacheMatch = swJs.match(/\bconst\s+CACHE\s*=\s*(['"])([^'"]+)\1/);
  if (!cacheMatch) {
    throw new Error('could not find `const CACHE = "..."` in sw.js');
  }
  const gbVersion = verMatch[2];
  const swCache = cacheMatch[2];
  const expectedCache = `gb-${gbVersion}`;
  if (swCache !== expectedCache) {
    throw new Error(
      `mismatch: index.html GB_VERSION is "${gbVersion}" (expected sw.js CACHE "${expectedCache}"), but sw.js has "${swCache}"`
    );
  }
  return `${gbVersion} === ${swCache}`;
});

// 5. sw.js FILES + BANK_FILES existence and banks/ precache coverage
runCheck('sw.js FILES existence and banks/ precache coverage', () => {
  const filesMatch = swJs.match(/\bFILES\s*=\s*(\[[\s\S]*?\])\s*;/);
  if (!filesMatch) {
    throw new Error('could not find `FILES = [...]` array in sw.js');
  }
  const files = vm.runInNewContext(filesMatch[1]);
  if (!Array.isArray(files) || files.length === 0) {
    throw new Error('sw.js FILES is empty or not an array');
  }

  const bankFilesMatch = swJs.match(/\bBANK_FILES\s*=\s*(\[[\s\S]*?\])\s*;/);
  const bankEntries = bankFilesMatch ? vm.runInNewContext(bankFilesMatch[1]) : [];
  if (bankFilesMatch && !Array.isArray(bankEntries)) {
    throw new Error('sw.js BANK_FILES is not an array');
  }

  const allEntries = [...files, ...bankEntries];
  const missingOnDisk = [];
  const normalizedSet = new Set();
  for (const entry of allEntries) {
    if (typeof entry !== 'string') {
      throw new Error(`non-string entry in sw.js precache list: ${String(entry)}`);
    }
    const clean = entry.replace(/^\.\//, '');
    normalizedSet.add(clean);
    const target = clean === '' ? ROOT : path.join(ROOT, clean);
    if (!fs.existsSync(target)) {
      missingOnDisk.push(entry);
    }
  }
  if (missingOnDisk.length > 0) {
    throw new Error(`sw.js precache entries missing on disk: ${missingOnDisk.join(', ')}`);
  }

  const bankFiles = walkFiles(path.join(ROOT, 'banks')).map(toPosixRel).sort();
  const uncachedBanks = bankFiles.filter((f) => !normalizedSet.has(f));
  if (uncachedBanks.length > 0) {
    throw new Error(`banks/ files missing from sw.js FILES/BANK_FILES: ${uncachedBanks.join(', ')}`);
  }

  // Ensure every local <script src="...">, <link rel="stylesheet" href="...">, and Worker script in index.html is precached and valid
  const localAssets = [];
  const srcRe = /<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi;
  let m;
  while ((m = srcRe.exec(indexHtml)) !== null) {
    const u = m[1];
    if (!/^https?:|^data:|^\/\//i.test(u)) localAssets.push({ type: 'js', path: u.replace(/^\.\//, '') });
  }
  const workerRe = /\bnew\s+Worker\s*\(\s*["']([^"']+)["']\s*\)/g;
  const workerScanSources = [indexHtml];
  for (const a of localAssets) {
    if (a.type === 'js' && a.path !== 'gb-wasm.js' && fs.existsSync(path.join(ROOT, a.path))) {
      workerScanSources.push(fs.readFileSync(path.join(ROOT, a.path), 'utf8'));
    }
  }
  for (const srcText of workerScanSources) {
    workerRe.lastIndex = 0;
    while ((m = workerRe.exec(srcText)) !== null) {
      const u = m[1];
      if (!/^https?:|^data:|^blob:|^\/\//i.test(u)) localAssets.push({ type: 'js', path: u.replace(/^\.\//, '') });
    }
  }
  const cssRe = /<link\b[^>]*\brel\s*=\s*["']stylesheet["'][^>]*\bhref\s*=\s*["']([^"']+)["'][^>]*>/gi;
  while ((m = cssRe.exec(indexHtml)) !== null) {
    const u = m[1];
    if (!/^https?:|^data:|^\/\//i.test(u)) localAssets.push({ type: 'css', path: u.replace(/^\.\//, '') });
  }
  for (const asset of localAssets) {
    if (!fs.existsSync(path.join(ROOT, asset.path))) {
      throw new Error(`index.html references missing local asset: ${asset.path}`);
    }
    if (!normalizedSet.has(asset.path)) {
      throw new Error(`local asset referenced by index.html is missing from sw.js FILES: ${asset.path}`);
    }
    if (asset.type === 'js' && asset.path !== 'gb-wasm.js') {
      nodeSyntaxCheck(asset.path);
    }
  }

  return `${files.length} app + ${bankEntries.length} bank precached entries, ${bankFiles.length}/${bankFiles.length} banks/ + ${localAssets.length} local assets covered`;
});

// 6. manifest.webmanifest JSON and icon existence
runCheck('manifest.webmanifest JSON and icons', () => {
  const manifestPath = path.join(ROOT, 'manifest.webmanifest');
  if (!fs.existsSync(manifestPath)) {
    throw new Error('manifest.webmanifest does not exist');
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  if (!Array.isArray(manifest.icons) || manifest.icons.length === 0) {
    throw new Error('manifest.webmanifest has no icons array');
  }
  const missingIcons = [];
  for (const icon of manifest.icons) {
    if (!icon || typeof icon.src !== 'string' || !icon.src.trim()) {
      throw new Error('manifest.webmanifest icon entry missing `src`');
    }
    const iconPath = path.join(ROOT, icon.src.replace(/^\.\//, ''));
    if (!fs.existsSync(iconPath)) {
      missingIcons.push(icon.src);
    }
  }
  if (missingIcons.length > 0) {
    throw new Error(`manifest.webmanifest icons missing on disk: ${missingIcons.join(', ')}`);
  }
  return `${manifest.icons.length} icons verified`;
});

// 7. node --test on any tests/**/*.test.mjs files
runCheck('Unit tests: tests/**/*.test.mjs', () => {
  const testFiles = walkFiles(path.join(ROOT, 'tests'))
    .filter((f) => f.endsWith('.test.mjs'))
    .map(toPosixRel)
    .sort();

  if (testFiles.length === 0) {
    return '0 test files found';
  }

  const result = spawnSync(process.execPath, ['--test', ...testFiles], {
    cwd: ROOT,
    stdio: 'inherit',
  });
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    throw new Error(`node --test exited with status ${result.status}`);
  }
  return `${testFiles.length} test file${testFiles.length === 1 ? '' : 's'} passed`;
});

if (failures > 0) {
  console.error(`\n${failures} check${failures === 1 ? '' : 's'} failed.`);
  process.exit(1);
}

console.log('\nAll checks passed.');
