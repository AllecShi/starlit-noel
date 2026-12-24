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
  src('app.js'),
  src('music.js')
].join('\n');
const html = src('shell.html')
  .replace('@@CODE@@', () => code)
  .replace('@@STYLES@@', () => src('page.css'))
  .replace('@@LABELS@@', () => read('assets/labels.css'))
  .replace('@@FONT@@', () => readFileSync('assets/GreatVibes-Regular.ttf').toString('base64'))
  .replace('src="assets/first-snow.mp3"', () =>
    process.argv.includes('--standalone')
      ? 'src="data:audio/mpeg;base64,' + readFileSync('assets/first-snow.mp3').toString('base64') + '"'
      : 'src="assets/first-snow.mp3"'
  )
  .replace('@@LICENSE@@', () => read('assets/OFL.txt'));
writeFileSync(process.argv.includes('--standalone') ? 'starlit-noel.html' : 'index.html', html);
console.log('Starlit Noël • ' + Math.ceil(Buffer.byteLength(html) / 1024) + ' KiB');
