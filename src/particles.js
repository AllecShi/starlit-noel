/* Positions are in world space. The second set of coordinates encodes an orbit
   (radius, azimuth, height) in a spiral galaxy. Each dot keeps its own orbit. */
const { sin, cos, PI, pow, sqrt, abs, max, min, exp, hypot } = Math,
  TAU = 2 * PI;
const clamp = (x, a = 0, b = 1) => max(a, min(b, x));
const lerp = (a, b, p) => a + (b - a) * p;
const ease = (p) => p * p * (3 - 2 * p);
function randomStream(s) {
  return (l = 0, h = 1) => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return lerp(l, h, (s >>> 0) / 4294967296);
  };
}
const TYPES = {
  PINE: 0,
  GOLD: 1,
  RUBY: 2,
  IVORY: 3,
  BULB: 4,
  SPARK: 5,
  STAR: 6,
  ORBIT: 7,
  SNOW: 8,
  SKY: 9,
  FLARE: 10
};
const STAR_Y = 1.067,
  FLOOR = -1.085;
function generateCloud() {
  const R = randomStream(0x29ac54),
    F = randomStream(0xc31dff);
  const { PINE, GOLD, RUBY, IVORY, BULB, SPARK, STAR, ORBIT, SNOW, SKY, FLARE } = TYPES;
  const gaussian = () => R() + R() + R() - 1.5;
  const out = new Float32Array(500000 * 12);
  let count = 0;
  function point(x, y, z, kind, tint, size, power, tag = 0) {
    if (count * 12 >= out.length) throw Error('Particle buffer is too small');
    const i = count++ * 12;
    out[i] = x;
    out[i + 1] = y;
    out[i + 2] = z;
    out[i + 3] = kind;
    out[i + 4] = tint;
    out[i + 5] = size;
    out[i + 6] = power;
    out[i + 7] = F();
    // The arms become less dense and less planar towards the outside.
    const S = F(),
      rich = kind === GOLD || kind === IVORY || kind === BULB || kind === STAR || kind === SPARK;
    const radius = kind === STAR ? 0.41 * S ** 2 : 2.02 * pow(S, rich ? 0.89 : 0.61);
    const arm = Math.floor(F(0, 3));
    const band = F() > 0.18;
    const phi =
      (arm * TAU) / 3 - 3.12 * pow(radius, 0.73) + (band ? (F() + F() - 1) * (0.29 + 0.22 * radius) : F(-PI, PI));
    out[i + 8] = radius;
    out[i + 9] = phi;
    out[i + 10] =
      (F() + F() + F() - 1.5) * (0.049 + 0.16 * exp(-radius * 4) + (band ? 0 : 0.36)) +
      0.032 * sin(3 * phi + radius * 3) * radius;
    out[i + 11] = tag;
  }
  function polar(r, a, y, ...props) {
    point(r * cos(a), y, r * sin(a), ...props);
  }
  const lamp = (x, y, z, scale = 1, c = R()) => {
    point(x, y, z, BULB, c, 6.5 * scale, 2.65 * scale);
    point(x, y, z, SPARK, c, 42 * scale, 0.62 * scale);
  };
  // Uneven, interleaved whorls. The leading shoot curves up at the end,
  // and pairs of secondary shoots fan out on either side of it.
  function bough(a, level, len, tip, bright) {
    const sweep = R(-0.19, 0.19),
      rise = 0.07 + 0.23 * len,
      depth = R(0.88, 1.2);
    const dx = cos(a),
      dz = sin(a),
      fat = 0.55 + 0.51 * level;
    const route = (t) => {
      const r = len * (0.11 + 0.89 * t),
        bend = len * sweep * sin(t * PI * 0.76);
      const y = tip + rise * (1 - t) ** 1.7 - 0.044 * depth * sin(PI * t) + 0.03 * fat * t ** 7;
      return [dx * r - dz * bend, y, dz * r + dx * bend];
    };
    for (let n = 0; n < 52; n++) {
      const t = R(),
        [x, y, z] = route(t);
      const hue = R() * 0.55 + 0.36 * t;
      point(
        x + gaussian() * 0.009,
        y + gaussian() * 0.011,
        z + gaussian() * 0.009,
        PINE,
        hue,
        R(1.1, 3.35),
        bright * R(0.22, 0.8)
      );
    }
    const pairs = Math.ceil(6 + level * 6.5);
    for (let j = 0; j < pairs; j++) {
      const t = 0.08 + (0.87 * (j + R())) / pairs,
        [x, y, z] = route(t);
      for (let side of [-1, 1]) {
        const opening = side * R(0.42, 1.31) * (1 - 0.23 * t);
        const ext = (0.055 + 0.116 * level) * (1 - 0.57 * t) * R(0.67, 1.24);
        const ex = cos(a + opening) * ext,
          ez = sin(a + opening) * ext;
        const dy = R(-0.066, 0.069) * fat + 0.026 * t;
        const tipColor = R(),
          amount = R(0.61, 1.24) * bright,
          n = 17 + Math.round(13 * level);
        for (let k = 0; k < n; k++) {
          const u = R(),
            b = (1 - u * 0.59) * fat;
          const off = gaussian() * 0.036 * b;
          const px = x + ex * u - off * sin(a + opening),
            pz = z + ez * u + off * cos(a + opening);
          const py = y + dy * u - 0.018 * sin(u * PI) + gaussian() * 0.04 * b;
          const shade = clamp(0.13 + 0.39 * tipColor + 0.19 * t + 0.18 * u + R(-0.2, 0.17));
          const r = R(1, 3.22) + (R() < 0.036 ? R(1, 2) : 0);
          const high = R() < 0.046 * t;
          point(px, py, pz, high ? IVORY : PINE, shade, r, amount * R(0.14, 0.86) * (0.36 + 0.55 * t + 0.63 * u));
        }
        if (t > 0.55 && R() < 0.108) lamp(x + ex, y + dy, z + ez, R(0.36, 0.92), R());
      }
    }
    const [x, y, z] = route(1);
    if (R() < 0.48) lamp(x, y, z, R(0.46, 1.22), R(0.18, 0.8));
  }
  const tiers = [0.027, 0.065, 0.112, 0.169, 0.229, 0.295, 0.367, 0.444, 0.526, 0.616, 0.712, 0.807, 0.904, 1];
  for (const [index, l] of tiers.entries()) {
    const rot = R(0, TAU),
      arms = Math.round(8 + 18 * l);
    for (let j = 0; j < arms; j++) {
      const a = rot + ((j + R(-0.23, 0.23)) * TAU) / arms;
      const radius = (0.027 + 0.688 * l ** 0.92) * R(0.87, 1.064);
      const y = 0.958 - l * 1.904 + R(-0.034, 0.034) + 0.018 * cos(a * 3 + 0.9 * index);
      bough(a, l, radius, y, R(0.62, 1.29));
    }
  }
  // A softer interior creates volume through the spaces in the branches.
  for (let i = 0; i < 22000; i++) {
    const v = sqrt(R()),
      r = (0.032 + v * 0.562) * sqrt(R());
    polar(r, R(0, TAU), 0.95 - 1.9 * v, PINE, R(0.04, 0.61), R(0.94, 3.5), R(0.053, 0.23));
  }
  for (let i = 0; i < 1100; i++) {
    polar(R(0.003, 0.05), R(0, TAU), R(FLOOR, -0.79), GOLD, R(0.03, 0.79), R(1.2, 3.3), R(0.1, 0.62));
  }

  // Four flowing turns of a broad, fine-stranded light ribbon. Offsets are
  // measured in the normal plane so it holds its shape from every side.
  function strand(t, twist = 0, spread = 0) {
    const a = t * TAU * 4.21 + 0.32 + 0.145 * sin(15 * t);
    const r = 0.043 + 0.756 * t ** 0.965 + 0.021 * sin(a * 2.3) + spread * cos(twist);
    return [r * cos(a), 0.961 - t * 1.877 + 0.054 * sin(1.77 * a + 0.1) + spread * sin(twist), r * sin(a)];
  }
  for (let j = 0; j < 7; j++) {
    const fixed = j < 4,
      n = fixed ? 3160 : 3530;
    for (let i = 0; i < n; i++) {
      const t = pow((i + R()) / n, 0.61),
        twist = TAU * (j * 0.21 + t * 2.72);
      let spread = (fixed ? 0.026 : gaussian() * 0.081) * (0.34 + 0.9 * t);
      const [x, y, z] = strand(t, twist, spread);
      const jtr = fixed ? 0.0022 : 0.012;
      const color = R();
      point(
        x + gaussian() * jtr,
        y + gaussian() * jtr,
        z + gaussian() * jtr,
        GOLD,
        clamp(0.24 + 0.14 * j + R(-0.16, 0.13)),
        R(0.8, 2.4),
        fixed ? R(0.32, 0.71) : R(0.22, 1.16),
        1
      );
    }
  }
  for (let i = 0; i < 228; i++) {
    const t = pow((i + 0.5) / 228, 0.62);
    const [x, y, z] = strand(t);
    lamp(x, y, z, i % 8 ? R(0.33, 0.68) : R(0.9, 1.53), 0.82);
  }
  // Each ornament is a spherical point shell. The shader lights its near
  // hemisphere with a moving highlight. Reject crowded or ribbon-covered sites.
  const balls = [];
  for (let i = 0; i < 2400 && balls.length < 108; i++) {
    const v = sqrt(R(0.013, 0.994)),
      a = R(0, TAU),
      r = 0.038 + 0.662 * v;
    const x = r * cos(a),
      z = r * sin(a),
      y = 0.945 - 1.874 * v;
    const size = R(0.027, 0.058) * (0.62 + 0.48 * v) * (balls.length < 36 ? 1.15 : 0.71);
    if (balls.some((p) => hypot(x - p.x, y - p.y, z - p.z) < size + p.r + 0.062)) continue;
    let onBand = false;
    for (let k = 0; k < 7; k++) {
      const [u, b, w] = strand(v + (k - 3) * 0.011);
      if (hypot(u - x, w - z, b - y) < size + 0.032) {
        onBand = true;
        break;
      }
    }
    if (onBand) continue;
    const kind = balls.length % 5 < 3 ? RUBY : balls.length % 5 === 3 ? GOLD : IVORY;
    balls.push({ x, y, z, r: size, kind });
    const n = Math.round(140 + size * 5500);
    const tint = R();
    for (let j = 0; j < n; j++) {
      const yy = 1 - (2 * (j + 0.5)) / n,
        rad = sqrt(1 - yy * yy),
        theta = j * 2.399963;
      const nx = cos(theta) * rad,
        nz = sin(theta) * rad;
      const band = i % 4 === 0 && abs(yy) < 0.055;
      point(
        x + size * nx,
        y + size * yy,
        z + size * nz,
        band ? GOLD : kind,
        tint,
        R(1.4, 3.08),
        R(0.29, 0.71),
        3 + (theta % TAU) + TAU * Math.round((yy + 1) * 150)
      );
    }
    for (let j = 0; j < 16; j++) point(x, y + size + 0.003 * j, z, GOLD, 0.68, 1.7, 0.42);
    if (R() < 0.7) lamp(x - 0.012, y + size * 0.81, z + 0.012, 0.49, 0.88);
  }
  // Five-pointed double pyramid with a lit ridge down each facet.
  const vertex = (i) => {
    const a = (i * PI) / 5 + PI * 0.5,
      r = i % 2 ? 0.058 : 0.134;
    return [r * cos(a), r * sin(a)];
  };
  for (let i = 0; i < 10; i++) {
    const a = vertex(i),
      b = vertex(i + 1);
    for (let j = 0; j < 890; j++) {
      const s = j < 205 ? 1 : sqrt(R()),
        u = j >= 205 && j < 310 ? 0 : R();
      const x = s * lerp(a[0], b[0], u),
        y = s * lerp(a[1], b[1], u);
      point(
        x,
        STAR_Y + y,
        (1 - s) * 0.044 * (R() < 0.5 ? 1 : -1),
        STAR,
        i % 2 ? 0.94 : 0.31,
        R(0.95, 2.19),
        (j < 310 ? 0.77 : i % 2 ? 0.3 : 0.18) * R(0.61, 1.26)
      );
    }
  }
  point(0, STAR_Y, 0, FLARE, 1, 297, 1.76);
  // Dust drifting in the thin layer of air surrounding the canopy.
  for (let i = 0; i < 5800; i++) {
    const v = R();
    polar(
      0.08 + v * 0.69 + 0.71 * R() ** 2.8,
      R(0, TAU),
      1.11 - 2.11 * v,
      R() < 0.61 ? GOLD : IVORY,
      R(),
      R(0.73, 2.8),
      R(0.12, 1.4),
      -1
    );
  }
  // Perspective star field, orbiting ground particles, and out-of-focus snow.
  for (let i = 0; i < 25500; i++) {
    const r = 0.12 + 2.92 * R() ** 1.47,
      a = R(0, TAU);
    const h = FLOOR + gaussian() * 0.018 + R() ** 9 * 0.17;
    polar(r, a, h, ORBIT, R(), R(0.88, 3.1), R(0.18, 1.75) * exp(-0.85 * r), 0);
  }
  for (let j = 0; j < 8; j++) {
    const r = [0.68, 0.74, 0.913, 0.94, 1.18, 1.21, 1.56, 1.78][j];
    const ph = R(0, TAU);
    for (let i = 0; i < 1650; i++) {
      const a = (i / 1650) * TAU;
      const b = 0.45 + 0.55 * sin(a * 3 + ph),
        fade = b * b;
      if (fade < 0.036) continue;
      polar(
        r + gaussian() * 0.006,
        a,
        FLOOR + 0.01 + sin(a * 3 + ph) * 0.012,
        ORBIT,
        j % 3 ? 0.85 : 0.24,
        R(1.1, 2.9),
        R(0.13, 0.74) * fade,
        1
      );
    }
  }
  for (let i = 0; i < 5100; i++) {
    const z = R(0.11, 1);
    point(R(-1, 1), R(-1, 1), z, SKY, R(), i % 77 ? R(0.7, 2.8) : R(12, 32), R(0.14, 1.2), i % 77 ? 0 : 1);
  }
  for (let i = 0; i < 470; i++) {
    const d = R();
    point(R(-1, 1), R(-1, 1), d, SNOW, R(), R(1.1, 4.3) + 14 * d ** 8, R(0.1, 0.77));
  }
  // Two travelling embers. Their curved wakes are evaluated at animation time.
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < 4400; i++) point(i / 4400, j * 0.5, R(-1, 1), 12, R(), R(0.86, 2.14), R(0.22, 1.07));
  }
  // Depth-only impostors shield the particle shells from the bright canopy behind them.
  for (const b of balls) point(b.x, b.y, b.z, 11, b.kind, b.r, 1);
  return out.slice(0, count * 12);
}
