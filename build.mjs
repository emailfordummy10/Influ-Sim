// Bundles the game into a single HTML file: dist/index.html (open directly) and dist/artifact.html.
import { createRequire } from 'node:module';
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const { build } = createRequire(import.meta.url)('esbuild');

const out = await build({
  entryPoints: ['src/main.tsx'], bundle: true, minify: true, write: false, format: 'iife', target: 'es2020',
  jsx: 'transform', define: { 'process.env.NODE_ENV': '"production"' },
  nodePaths: process.env.NODE_PATH ? [process.env.NODE_PATH] : [],
});
const js = out.outputFiles[0].text.replaceAll('</script', '<\\/script');
const css = readFileSync('src/styles.css', 'utf8');
const page = `<title>Influencer Simulator</title>
<meta name="claude:search" content="Cozy isometric 3D life sim for phones. Walk around a small old rental room, use furniture, film and post content, and grow followers from zero.">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Mali:wght@500;700&family=IBM+Plex+Sans+Thai+Looped:wght@400;600&display=swap">
<style>${css}</style>
<div id="root"></div>
<script>${js}</script>
`;
mkdirSync('dist', { recursive: true });
cpSync('public', 'dist', { recursive: true }); // uploaded images and files are served as-is
writeFileSync('dist/artifact.html', page);
// Install-as-app tags only make sense on the deployed site, not in the single-file preview.
const pwa = `<link rel="manifest" href="/manifest.webmanifest">
<meta name="theme-color" content="#2a2238">
<link rel="icon" href="/icon-192.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<script>if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('/sw.js');</script>`;

writeFileSync('dist/index.html', `<!doctype html>\n<html lang="th">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n${pwa}\n${page}</html>\n`);
console.log(`built dist/index.html (${(page.length / 1024).toFixed(0)} KB)`);
