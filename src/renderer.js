const paintSets = [
  [0.003, 0.042, 0.035, 0.024, 0.5, 0.254, 0.61, 1, 0.71, 1, 0.532, 0.106, 1, 0.89, 0.56, 0.873, 0.008, 0.019],
  [0.008, 0.011, 0.072, 0.07, 0.32, 0.99, 0.45, 0.94, 1, 0.24, 0.83, 1, 0.91, 0.96, 1, 0.37, 0.073, 1],
  [0.047, 0.009, 0.061, 0.57, 0.082, 0.399, 1, 0.44, 0.65, 1, 0.51, 0.24, 1, 0.86, 0.72, 0.81, 0.045, 0.201]
].map((a) => new Float32Array(a));
function createGPU(canvas, points, slim) {
  // Resizing a live WebGL drawing buffer can detach the composited layer in
  // WebKit. Keep its display surface stable; only resize the HDR targets.
  const stableSurface =
    /AppleWebKit/.test(navigator.userAgent) &&
    (!/Chrome\/|Chromium\//.test(navigator.userAgent) || /iP(hone|ad|od)/.test(navigator.userAgent));
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer: false
  });
  if (!gl) throw Error('WebGL 2 unavailable');
  const hdr = !!gl.getExtension('EXT_color_buffer_float');
  const format = hdr ? gl.RGBA16F : gl.RGBA8;
  const texType = hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
  const shader = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
    return sh;
  };
  function program(vs, fs) {
    const id = gl.createProgram();
    const vert = shader(gl.VERTEX_SHADER, vs),
      frag = shader(gl.FRAGMENT_SHADER, fs);
    gl.attachShader(id, vert);
    gl.attachShader(id, frag);
    gl.linkProgram(id);
    gl.deleteShader(vert);
    gl.deleteShader(frag);
    if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(id));
    const p = { id };
    for (let i = 0; i < gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS); i++) {
      const n = gl.getActiveUniform(id, i).name;
      p[n.split('[')[0]] = gl.getUniformLocation(id, n);
    }
    return p;
  }
  const dots = program(shaders.cloudVS, shaders.cloudFS);
  const blur = program(shaders.quadVS, shaders.bloomFS);
  const final = program(shaders.quadVS, shaders.finishFS);
  const fog = program(shaders.quadVS, shaders.mistFS);
  const vao = gl.createVertexArray();
  const vbo = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  // Deterministic thinning keeps identical screen positions when quality changes.
  let packed = points,
    thinning = 1;
  if (slim) {
    const rand = randomStream(38911);
    let n = 0;
    packed = new Float32Array(points.length);
    for (let i = 0; i < points.length; i += 12) {
      const kind = points[i + 3];
      if (kind <= 3 && points[i + 11] !== -1 && rand() < 0.54) continue;
      if (kind === 7 && rand() < 0.44) continue;
      packed.set(points.subarray(i, i + 12), n);
      n += 12;
    }
    packed = packed.subarray(0, n);
    thinning = 1.75;
  }
  gl.bufferData(gl.ARRAY_BUFFER, packed, gl.STATIC_DRAW);
  const count = packed.length / 12;
  let shellStart = count;
  while (shellStart > 0 && packed[(shellStart - 1) * 12 + 3] === 11) shellStart--;
  for (let a = 0; a < 3; a++) {
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 48, a * 16);
  }
  gl.bindVertexArray(null);
  let screens = [],
    levels = [],
    base,
    mist,
    w,
    h;
  function framebuffer(width, height, low = false) {
    const f = gl.createFramebuffer(),
      tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      low ? gl.RGBA8 : format,
      width,
      height,
      0,
      gl.RGBA,
      low ? gl.UNSIGNED_BYTE : texType,
      null
    );
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)
      throw Error('Framebuffer not supported');
    let s = { w: width, h: height, f, tex };
    screens.push(s);
    return s;
  }
  function target(s) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, s ? s.f : null);
    gl.viewport(0, 0, s ? s.w : gl.drawingBufferWidth, s ? s.h : gl.drawingBufferHeight);
  }
  function uniformTexture(loc, src, i) {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, src.tex);
    gl.uniform1i(loc, i);
  }
  function rect() {
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function resize(width, height) {
    if (w === width && h === height) return;
    if (!stableSurface || !w) {
      canvas.width = width;
      canvas.height = height;
    }
    for (const s of screens) {
      gl.deleteTexture(s.tex);
      gl.deleteFramebuffer(s.f);
      if (s.depth) gl.deleteRenderbuffer(s.depth);
    }
    screens = [];
    levels = [];
    w = width;
    h = height;
    gl.activeTexture(gl.TEXTURE0);
    base = framebuffer(w, h);
    base.depth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, base.depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, base.depth);
    for (let i = 1; i <= 5; i++) levels.push(framebuffer(max(1, w >> i), max(1, h >> i)));
    const f = min(1, 1350 / max(w, h));
    mist = framebuffer(max(1, Math.round(w * f)), max(1, Math.round(h * f)), true);
    target(mist);
    gl.disable(gl.BLEND);
    gl.useProgram(fog.id);
    gl.uniform1f(fog.aspect, w / h);
    rect();
    target(null);
  }
  const hues = new Float32Array(18);
  let theme = -1,
    lastT = 0;
  function draw(s) {
    const palette = paintSets[s.theme];
    if (theme < 0 || s.static) hues.set(palette);
    theme = s.theme;
    const amount = 1 - exp(-clamp(s.time - lastT, 0.005, 0.12) * 5.8);
    for (let i = 0; i < hues.length; i++) hues[i] = lerp(hues[i], palette[i], amount);
    lastT = s.time;
    target(base);
    gl.clearColor(0, 0, 0, 0);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.useProgram(dots.id);
    gl.uniform4f(dots.screen, w / h, h, s.scale, s.center);
    gl.uniform4f(dots.motion, s.time, s.yaw, s.pitch, s.spread);
    gl.uniform1f(dots.uZoom, s.zoom);
    gl.uniform1f(dots.thinning, thinning);
    gl.uniform3fv(dots.hues, hues);
    gl.bindVertexArray(vao);
    if (s.spread < 0.23) {
      gl.enable(gl.DEPTH_TEST);
      gl.drawArrays(gl.POINTS, shellStart, count - shellStart);
      gl.depthMask(false);
    }
    gl.drawArrays(gl.POINTS, 0, shellStart);
    gl.disable(gl.DEPTH_TEST);
    gl.bindVertexArray(null);
    // Downsample then accumulate successively wider kernels into a soft glow.
    gl.disable(gl.BLEND);
    gl.useProgram(blur.id);
    gl.uniform1i(blur.up, 0);
    let src = base;
    for (let dst of levels) {
      target(dst);
      uniformTexture(blur.image, src, 0);
      gl.uniform2f(blur.stepSize, 0.63 / src.w, 0.63 / src.h);
      rect();
      src = dst;
    }
    gl.enable(gl.BLEND);
    gl.uniform1i(blur.up, 1);
    for (let i = levels.length - 2; i >= 0; i--) {
      target(levels[i]);
      uniformTexture(blur.image, src, 0);
      gl.uniform2f(blur.stepSize, 0.94 / src.w, 0.94 / src.h);
      rect();
      src = levels[i];
    }
    gl.disable(gl.BLEND);
    target(null);
    gl.useProgram(final.id);
    uniformTexture(final.scene, base, 0);
    uniformTexture(final.bloom, src, 1);
    uniformTexture(final.sky, mist, 2);
    const edge = 1 - s.center + (FLOOR * cos(s.pitch) * s.scale * s.zoom * 4.8) / (4.8 - FLOOR * sin(s.pitch));
    gl.uniform4f(
      final.lens,
      w / h,
      edge,
      (1 - smooth01(s.spread * 1.73)) * clamp(1.25 - s.pitch * 1.57),
      s.scale * s.zoom
    );
    gl.uniform1f(final.intensity, hdr ? 1 : 1.18);
    gl.uniform1f(final.t, s.time);
    gl.uniform3fv(final.hues, hues);
    rect();
  }
  return { resize, draw, count, gl };
}
function smooth01(n) {
  return ease(clamp(n));
}
