import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const read = (f) => readFileSync(f, 'utf8');
const src = (f) => read('src/' + f);
const shaders = {
  cloudVS: src('cloud.vert'),
  cloudFS: src('cloud.frag'),
  quadVS: src('quad.vert'),
  mistFS: src('mist.frag'),
  bloomFS: src('bloom.frag'),
  finishFS: src('finish.frag')
};
const code = [
  'const shaders=' + JSON.stringify(shaders) + ';',
  src('particles.js'),
  src('renderer.js'),
  src('fallback.js'),
  src('app.js')
].join('\n');
const html = src('shell.html')
  .replace('@@CODE@@', () => code)
  .replace('@@STYLES@@', () => src('page.css'))
  .replace('@@LABELS@@', () => read('assets/labels.css'))
  .replace('@@FONT@@', () => readFileSync('assets/GreatVibes-Regular.ttf').toString('base64'))
  .replace('@@LICENSE@@', () => read('assets/OFL.txt'));
writeFileSync('index.html', html);
console.log('Starlit Noël • ' + Math.ceil(Buffer.byteLength(html) / 1024) + ' KiB');
