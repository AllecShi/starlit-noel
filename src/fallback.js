/* Lightweight projected point renderer for browsers without WebGL 2.
   The two renderers share their geometry, camera convention and interaction state. */
function createFallback(canvas, data) {
  const ctx = canvas.getContext('2d', { alpha: false });
  const { PINE, GOLD, RUBY, IVORY, BULB, SPARK, STAR, ORBIT, SNOW, SKY, FLARE } = TYPES;
  const { sin, cos, min, max, sqrt, abs } = Math;
  const colors = [
    ['#052541', '#0a73af', '#02bd85', '#40f398', '#adffce', '#fe950c', '#ffce55', '#fffae1', '#ff162e'],
    ['#111942', '#584dbe', '#1664dd', '#3dbdff', '#80e8ff', '#8bc7ff', '#c8f9ff', '#f1feff', '#b841ff'],
    ['#30103c', '#693393', '#a140e4', '#e65aff', '#ffbee9', '#ff845f', '#ffe09e', '#fff1ec', '#ff3377']
  ];
  const off = (w, h) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  };
  const backdrop = off(1, 1),
    atlas = off(64 * 12, 64),
    crown = off(512, 512);
  let width = 1,
    height = 1,
    theme = -1,
    quality = 1,
    slowFrames = 0;
  const { PI } = Math;
  function glow(c, x, y, r, col, amount) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col);
    g.addColorStop(0.27, col + '9c');
    g.addColorStop(1, col + '00');
    c.globalAlpha = amount;
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function flare(c, x, y, r, col) {
    c.save();
    c.translate(x, y);
    c.scale(r, r);
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(0, -1);
    for (let k = 0; k < 4; k++) {
      c.bezierCurveTo(0.028, -0.038, 0.038, -0.028, 1, 0);
      c.rotate(PI / 2);
    }
    c.closePath();
    c.fill();
    c.restore();
  }
  // One atlas keeps all the small particle draws on the same texture.
  function palette(id) {
    theme = id;
    const p = colors[theme],
      a = atlas.getContext('2d');
    a.clearRect(0, 0, atlas.width, 64);
    for (let i = 0; i < 12; i++) {
      const x = 64 * i + 32,
        col = p[i < 7 ? i + 2 : i === 10 ? 5 : i === 11 ? 4 : 6];
      const g = a.createRadialGradient(x, 32, 0, x, 32, 31);
      g.addColorStop(0, i === 7 || i === 8 ? p[7] : col);
      g.addColorStop(i >= 7 ? 0.075 : 0.24, i === 7 ? p[7] : col);
      g.addColorStop(i >= 7 ? 0.18 : 0.34, col + (i >= 7 ? '90' : 'df'));
      g.addColorStop(0.54, col + (i >= 7 ? '2a' : '40'));
      g.addColorStop(1, col + '00');
      a.fillStyle = g;
      a.fillRect(x - 32, 0, 64, 64);
      if (i === 8) flare(a, x, 32, 32, p[7]);
      if (i === 9) {
        a.clearRect(x - 32, 0, 64, 64);
        glow(a, x, 32, 32, p[7], 1);
      }
    }
    const b = backdrop.getContext('2d'),
      w = backdrop.width,
      h = backdrop.height;
    const random = randomStream(5147);
    // Sample a gently warped nebula once. Direct pixel values avoid accumulated
    // gradient dithering, especially in the darkest areas on mobile screens.
    const image = b.createImageData(w, h),
      pixels = image.data;
    const rgb = (hex) => [1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16));
    const shade = rgb(p[0]),
      halo = rgb(p[1]),
      base = [1, 3, 14];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const u = x / w - 0.5,
          v = y / h - 0.46;
        const warp = v + 0.43 * u + 0.053 * cos(u * 8 + 1) + 0.022 * sin(u * 26 - v * 5);
        const a = Math.exp(-6.3 * (u * u + v * v)) * 0.7;
        const wisps = warp + 0.035 * sin(19 * warp + u * 12) + 0.009 * sin(v * 91 + u * 38);
        const mist =
          Math.exp(-46 * warp * warp) * (0.069 + 0.05 * cos(u * 16 + v * 9)) +
          Math.exp(-344 * wisps * wisps) * (0.043 + 0.016 * sin(u * 58 + v * 8));
        const offset = (y * w + x) * 4,
          fuzz = random(-0.83, 0.83);
        for (let ch = 0; ch < 3; ch++) pixels[offset + ch] = base[ch] + shade[ch] * a + halo[ch] * mist + fuzz;
        pixels[offset + 3] = 255;
      }
    b.putImageData(image, 0, 0);
    const c = crown.getContext('2d'),
      o = 256,
      r = 102;
    c.clearRect(0, 0, 512, 512);
    glow(c, o, o, 254, p[5], 0.46);
    c.globalAlpha = 0.62;
    for (let j = 0; j < 60; j++) {
      const t = random(0, 2 * PI),
        d = random(114, 247);
      const x = o + d * cos(t),
        y = o + d * sin(t);
      const fg = c.createLinearGradient(o, o, x, y);
      fg.addColorStop(0, p[6]);
      fg.addColorStop(1, p[6] + '00');
      c.lineWidth = random(0.5, 2.7);
      c.strokeStyle = fg;
      c.beginPath();
      c.moveTo(o, o);
      c.lineTo(x, y);
      c.stroke();
    }
    c.globalAlpha = 0.9;
    for (let j = 0; j < 10; j++) {
      const angle = (j * PI) / 5 - PI / 2,
        beta = angle + PI / 5,
        ra = j % 2 ? 0.434 * r : r,
        rb = j % 2 ? r : r * 0.434;
      c.beginPath();
      c.moveTo(o, o);
      c.lineTo(o + ra * cos(angle), o + ra * sin(angle));
      c.lineTo(o + rb * cos(beta), o + rb * sin(beta));
      c.closePath();
      c.fillStyle = p[j % 2 ? 5 : 6];
      c.fill();
      c.strokeStyle = p[7];
      c.lineWidth = 1.5;
      c.stroke();
    }
    flare(c, o, o, 196, p[7]);
    b.globalCompositeOperation = 'source-over';
    b.globalAlpha = 1;
  }
  // Sample by material, not by a shared stride. This preserves thin decorations
  // and the bright globes while thinning the dense interior and the distant sky.
  const list = [],
    sky = [],
    snow = [];
  const random = randomStream(6012);
  for (let i = 0; i < data.length; i += 12) {
    const k = data[i + 3],
      s = data[i + 7],
      tag = data[i + 11],
      color = data[i + 4];
    if (k === SKY) {
      if (s < 0.25 || tag) sky.push(i);
      continue;
    }
    if (k === SNOW) {
      if (s < 0.56) snow.push(i);
      continue;
    }
    if (k === SPARK || k >= FLARE) continue;
    const chance =
      k === PINE
        ? 0.064
        : k === GOLD
          ? tag === 1
            ? 0.142
            : 0.086
          : k === RUBY
            ? 0.097
            : k === IVORY
              ? 0.097
              : k === BULB
                ? 1
                : k === STAR
                  ? 0.061
                  : tag === 1
                    ? 0.139
                    : 0.053;
    if (random() > chance) continue;
    const x = data[i],
      z = data[i + 2];
    const mat =
      k === PINE
        ? color < 0.57
          ? 0
          : color < 0.83
            ? 1
            : 2
        : k === GOLD
          ? color < 0.62
            ? 3
            : 4
          : k === RUBY
            ? 6
            : k === IVORY
              ? 5
              : k === BULB
                ? s < 0.21
                  ? 8
                  : 7
                : k === STAR
                  ? 5
                  : color > 0.39
                    ? 4
                    : 2;
    // Tighten the arm profile on the sparse sample, leaving a faint halo.
    const r = data[i + 8],
      phi = data[i + 9],
      arm = (2 * PI) / 3;
    const centerline = -3.12 * r ** 0.73;
    const offset = phi - centerline - Math.round((phi - centerline) / arm) * arm;
    const close = s < 0.71;
    list.push({
      x,
      y: data[i + 1],
      z,
      k,
      tag,
      s,
      mat,
      keep: random(),
      r: 1 / (sqrt(x * x + z * z) + 0.025),
      power: data[i + 6],
      size: data[i + 5],
      orbit: r,
      phi: phi - (close ? 0.73 : 0) * offset,
      height: data[i + 10] * (close ? 0.47 : 1),
      close,
      launchX: cos(s * 2 * PI * 9.2),
      launchY: sin(s * 2 * PI * 5.7),
      launchZ: sin(s * 2 * PI * 9.2)
    });
  }
  function resize(w, h) {
    canvas.width = width = Math.max(1, Math.round(w));
    canvas.height = height = Math.max(1, Math.round(h));
    const density = min(0.66, 540 / max(width, height));
    backdrop.width = Math.ceil(width * density);
    backdrop.height = Math.ceil(height * density);
    theme = -1;
    slowFrames = 0;
  }
  function draw(state) {
    const start = performance.now();
    const { time: t, yaw, pitch, zoom, spread, scale, center } = state;
    const themeId = Math.round(state.theme) || 0;
    if (theme !== themeId) palette(themeId);
    const w = width,
      h = height,
      mid = w * 0.5,
      world = scale * zoom * h;
    const cy = h * (center + (0.488 - center) * ease(clamp((spread - 0.09) / 0.88)));
    const ca = cos(yaw),
      sa = sin(yaw),
      cp = cos(pitch),
      sp = sin(pitch),
      floorCos = cos(t * 0.06),
      floorSin = sin(t * 0.06);
    const dustSize = min(h / 920, w / 650),
      galaxyFit = min(0.89, (0.222 * w) / (scale * h));
    const small = min(1, (0.75 * w) / h);
    const shapeScale = 1 - (1 - sqrt(galaxyFit)) * spread;
    const galaxyTilt = 0.45 + 0.31 * (1 - small),
      diskCos = cos(galaxyTilt),
      diskSin = sin(galaxyTilt);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(backdrop, 0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    const stamp = (idx, x, y, r) => ctx.drawImage(atlas, idx * 64, 0, 64, 64, x - r * 0.5, y - r * 0.5, r, r);
    for (let j = 0; j < sky.length; j++) {
      const i = sky[j],
        s = data[i + 7],
        z = data[i + 2];
      const x = mid * (1 + data[i]) + 0.025 * w * z * sin(yaw + t * 0.011),
        y = h * (1 + data[i + 1]) * 0.5;
      const radius = max(2.25, data[i + 5] * dustSize * (data[i + 11] ? 1.1 : 1.89));
      ctx.globalAlpha = (0.37 + 0.27 * sin(s * 45 + t * (0.56 + z))) * (0.48 + z * 0.41);
      stamp(data[i + 11] ? 8 : data[i + 4] > 0.53 ? 5 : 2, x, y, radius);
    }
    const baseZ = FLOOR * sp,
      baseK = 4.8 / (4.8 - baseZ),
      floorY = cy - world * FLOOR * cp * baseK;
    const baseWidth = world * baseK;
    ctx.globalAlpha = 0.23 * (1 - spread);
    ctx.drawImage(
      atlas,
      10 * 64,
      0,
      64,
      64,
      mid - 1.33 * baseWidth,
      floorY - 0.22 * baseWidth,
      2.66 * baseWidth,
      0.44 * baseWidth
    );
    const skyMix = 1 - ease(clamp(spread / 0.67));
    const starS = (4.8 / (4.8 - STAR_Y * sp)) * world,
      starY = cy - STAR_Y * cp * starS;
    if (skyMix > 0.005) {
      ctx.globalAlpha = (1 - ease(clamp(spread / 0.27))) * (0.84 + 0.085 * cos(1.68 * t));
      const side = 0.672 * starS;
      ctx.drawImage(crown, mid - side * 0.5, starY - side * 0.5, side, side);
    }
    if (spread > 0.005) {
      ctx.globalAlpha = spread * 0.39;
      ctx.drawImage(atlas, 10 * 64, 0, 64, 64, mid - world * 0.71, cy - world * 0.51, world * 1.42, world * 1.02);
    }
    const fast = quality < 0.73;
    for (let j = 0; j < list.length; j++) {
      const a = list[j],
        k = a.k,
        s = a.s;
      if (a.keep > quality && k !== BULB) continue;
      const floor = k === ORBIT;
      if (floor && spread > 0.986) continue;
      let x = a.x,
        y = a.y,
        z = a.z;
      if (a.tag === -1) y += 0.039 * sin(0.6 * t + s * 57);
      if (floor) {
        const tmp = x * floorCos - z * floorSin;
        z = x * floorSin + z * floorCos;
        x = tmp;
      }
      let vx = x * ca + z * sa,
        rz = z * ca - x * sa;
      if (k === STAR) {
        vx = x;
        rz = z * cp - (y - STAR_Y) * sp;
        y = STAR_Y + (y - STAR_Y) * cp + z * sp;
      }
      let visible = floor ? skyMix : k === STAR ? 1 : Math.min(1, 0.48 + 0.67 * rz * a.r);
      if (a.tag === -1) visible = 0.88;
      if (spread > 0 && !floor) {
        const m = ease(clamp((spread - 0.145 * s) / 0.855)),
          sweep = 4 * m * (1 - m);
        const orbit = a.orbit * galaxyFit;
        const angle = a.phi - yaw + 0.22 + 0.75 * (1 - m);
        const tx = orbit * cos(angle),
          tz = orbit * sin(angle),
          ty = a.height * galaxyFit;
        const dx = vx + 0.43 * a.launchX,
          dy = y + 0.43 * a.launchY,
          dz = rz + 0.43 * a.launchZ;
        const kick = ((0.26 + 0.6 * s) * (0.37 + 0.63 * small)) / sqrt(dx * dx + dy * dy + dz * dz + 0.00001);
        vx += (tx - vx) * m + sweep * (dx * kick + 0.17 * a.launchX);
        y += (ty * diskCos - tz * diskSin - y) * m + sweep * (dy * kick + 0.17 * a.launchY);
        rz += (tz * diskCos + ty * diskSin - rz) * m + sweep * (dz * kick + 0.17 * a.launchZ);
        const twist = sweep * (1.48 + s * 0.91),
          u = cos(twist),
          v = sin(twist),
          temp = vx * u - rz * v;
        rz = vx * v + rz * u;
        vx = temp;
        visible += ((a.close ? 0.92 : 0.38) * min(1, (2.1 - a.orbit) * 2.6) - visible) * m;
      }
      if (visible < 0.035) continue;
      const vy = y * cp - rz * sp,
        vz = y * sp + rz * cp;
      const dist = (world * 4.8) / (4.8 - vz),
        sx = mid + vx * dist,
        sy = cy - vy * dist;
      if (sx < -25 || sy < -25 || sx > w + 25 || sy > h + 25) continue;
      const pulse = 0.82 + 0.18 * sin(t * (1.32 + s) + s * 99);
      const alpha = k === BULB ? 0.92 : k === STAR ? 0.35 : 0.24 + min(a.power, 0.96) * 0.65;
      ctx.globalAlpha = min(1, alpha * pulse * visible * (0.83 + 0.17 / quality));
      const size =
        k === BULB
          ? 0.0105
          : k === RUBY
            ? 0.017
            : k === STAR
              ? 0.0085
              : k === PINE
                ? 0.0119
                : k === ORBIT
                  ? 0.0087
                  : k === IVORY
                    ? 0.012
                    : 0.0107;
      let diameter = max(2.12, min(0.093, size * a.size) * dist * (1 - 0.15 * spread) * shapeScale);
      if (k === BULB) diameter *= 1 - 0.48 * spread;
      if (k === ORBIT) diameter *= 0.78;
      stamp(a.mat, sx, sy, diameter);
      if (k === BULB && !fast && s < 0.4) {
        ctx.globalAlpha *= 0.39;
        stamp(10, sx, sy, diameter * 1.94);
      }
    }
    for (let j = 0; j < snow.length; j++) {
      const i = snow[j],
        d = data[i + 2],
        phase = data[i + 7] * 6;
      const x = w * ((data[i] + 1) * 0.5 + 0.042 * sin(0.4 * t + phase));
      const y = h * (((data[i + 1] + 1) * 0.5 + t * (0.006 + 0.013 * d)) % 1);
      ctx.globalAlpha = data[i + 6] * (0.64 - 0.4 * d);
      stamp(d > 0.8 ? 9 : 5, x, y, max(2, data[i + 5] * dustSize * 1.85));
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    // Only drop the sample budget after sustained expensive frames.
    slowFrames = max(0, slowFrames + (performance.now() - start > 26 ? 1 : -1));
    if (slowFrames > 10) {
      quality = max(0.42, quality * 0.78);
      slowFrames = 0;
    }
  }
  return { resize, draw };
}
