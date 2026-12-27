import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const ROOT = path.resolve(__dirname, '..');

const APP_MODULES = [
  'index.html',
  'gb-dsp-core.js',
  'gb-sampling.js',
  'gb-gen-perf.js',
  'gb-breaks-ui.js',
];

export function loadAppSource() {
  return APP_MODULES
    .map((rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8'))
    .join('\n');
}
