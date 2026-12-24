/* Generate the fixed labels as high-density transparent text masks. This keeps
   the same Chinese typography on phones that don't ship with these fonts. */
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright-core');
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const p = await browser.newPage();
  const rules = await p.evaluate(async () => {
    const face = await new FontFace('Han', 'local("Microsoft YaHei")').load();
    document.fonts.add(face);
    const labels = {
      rotate: ['自动旋转', 13.5, 1],
      burst: ['散开', 14.5, 1.5],
      gather: ['聚合', 14.5, 1.5],
      desktop: ['拖动旋转  ·  滚轮缩放', 12.6, 0.82],
      touch: ['单指旋转  ·  双指缩放', 12.6, 0.82],
      saved: ['已生成图片', 14, 1],
      error: ['暂时无法保存图片', 14, 1]
    };
    return Object.entries(labels)
      .map(([id, [word, size, gap]]) => {
        const canvas = document.createElement('canvas');
        const c = canvas.getContext('2d');
        c.font = size * 4 + 'px Han';
        const glyphs = [...word];
        const widths = glyphs.map((a) => c.measureText(a).width);
        const w = Math.ceil(widths.reduce((a, b) => a + b) / 4 + gap * (glyphs.length - 1) + 2);
        canvas.width = 4 * w;
        canvas.height = 96;
        c.fillStyle = 'white';
        c.textBaseline = 'middle';
        c.font = (id === 'burst' || id === 'gather' ? 'bold ' : '') + size * 4 + 'px Han';
        let x = 4;
        glyphs.forEach((g, i) => {
          c.fillText(g, x, 46);
          x += widths[i] + gap * 4;
        });
        const mask = 'url(' + canvas.toDataURL() + ')';
        return (
          '.label[data-art=' +
          id +
          ']{width:' +
          w +
          'px;height:24px;-webkit-mask-image:' +
          mask +
          ';mask-image:' +
          mask +
          '}'
        );
      })
      .join('\n');
  });
  writeFileSync(new URL('assets/labels.css', import.meta.url), rules);
} finally {
  await browser.close();
}
