// Builds dist/AeonSiege.html: the whole game (code, styles, fonts, icon) in one offline file.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
const js = (await build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', minify: true, write: false, target: 'es2020' })).outputFiles[0].text;
// inline every font url(...) in the stylesheet as base64
const css = readFileSync('style.css', 'utf8').replace(/url\((node_modules\/[^)]+\.woff2)\)/g, (m, p) =>
  existsSync(p) ? `url(data:font/woff2;base64,${readFileSync(p).toString('base64')})` : m);
const icon = existsSync('icons/icon-192.png') ? 'data:image/png;base64,' + readFileSync('icons/icon-192.png').toString('base64') : '';
let html = readFileSync('index.html', 'utf8');
html = html
  .replace(/<link rel="icon"[^>]*>/, icon ? `<link rel="icon" href="${icon}">` : '')
  .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`)
  .replace(/<script type="module" src="src\/main.js"><\/script>/, () => `<script>${js.replace(/<\/script/g, '<\\/script')}</script>`);
mkdirSync('dist', { recursive: true });
writeFileSync('dist/AeonSiege.html', html);
console.log('dist/AeonSiege.html', (html.length / 1024).toFixed(0), 'KB');
