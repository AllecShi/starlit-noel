const $ = (id) => document.getElementById(id);
const stage = $('stage'),
  root = document.body,
  range = $('morph');
const smallDevice = matchMedia('(pointer:coarse)').matches || min(innerWidth, innerHeight) < 570;
const reduce = matchMedia('(prefers-reduced-motion:reduce)');
const state = {
  time: 1.1,
  yaw: -0.28,
  pitch: 0.105,
  zoom: 1,
  spread: 0,
  scale: 0.324,
  center: 0.449,
  theme: 0,
  aspect: 1
};
const contacts = new Map();
let spin = !reduce.matches,
  velocity = 0,
  zoomGoal = 1,
  flight = null,
  gesture,
  quality = 1;
let renderer,
  canvas = $('art'),
  data,
  noticeId,
  prev = 0,
  request = 0,
  resizeQueued = false,
  dirty = true;
let userMotion = false,
  slowFrames = 0,
  goodFrames = 0,
  lastScaleChange = 0;
const updateZoom = (amount) => {
  zoomGoal = clamp(amount, 0.55, 2.45);
  dirty = true;
};
function auto(on) {
  spin = on;
  velocity = 0;
  $('spin').setAttribute('aria-pressed', String(on));
}
function tell(name) {
  const t = $('toast');
  t.firstElementChild.dataset.art = name;
  t.classList.add('show');
  clearTimeout(noticeId);
  noticeId = setTimeout(() => t.classList.remove('show'), 1600);
}
function palette(i) {
  state.theme = i;
  document.querySelectorAll('.swatch').forEach((b) => b.setAttribute('aria-pressed', String(i === +b.dataset.theme)));
  dirty = true;
}
function refreshMorph() {
  const target = flight ? flight.to : state.spread;
  const out = target >= 0.5,
    b = $('burst');
  if (b.classList.contains('out') !== out) {
    b.classList.toggle('out', out);
    b.querySelector('span').dataset.art = out ? 'gather' : 'burst';
    b.setAttribute('aria-label', out ? '聚合' : '散开');
    b.title = (out ? '聚合' : '散开') + ' · Enter';
  }
  range.value = String(Math.round(state.spread * 1000));
  range.style.setProperty('--progress', state.spread * 100 + '%');
  range.setAttribute('aria-valuetext', Math.round(state.spread * 100) + '%');
}
function morph(to) {
  const span = abs(to - state.spread);
  if (reduce.matches || span < 0.002) {
    flight = null;
    state.spread = to;
  } else flight = { from: state.spread, to, elapsed: 0, duration: 0.48 + 1.99 * sqrt(span) };
  refreshMorph();
  dirty = true;
}
function toggle() {
  morph((flight ? flight.to : state.spread) < 0.5 ? 1 : 0);
}
function reset() {
  updateZoom(1);
  state.pitch = 0.105;
  state.yaw = -0.28;
  auto(!reduce.matches);
  morph(0);
}
function size() {
  const w = max(1, stage.clientWidth),
    h = max(1, stage.clientHeight);
  state.aspect = w / h;
  const portrait = state.aspect < 1.04;
  const compact = h < 550 && !portrait;
  const top = portrait ? min(0.235, ($('full').getBoundingClientRect().bottom + 12) / h) : 0.045;
  const deck = ($('dock').getBoundingClientRect().top - 12) / h;
  const paletteTop = $('palettes').getBoundingClientRect().top / h;
  const safeBottom = w <= 830 && !compact ? paletteTop - 0.008 : 1;
  const bottom = min(
    safeBottom,
    compact ? min(0.84, deck) : portrait ? min(0.84, deck - 0.032) : min(0.858, deck + 0.01)
  );
  state.scale = min(0.325, max(0.115, (bottom - top) / 2.49), state.aspect * 0.532);
  state.center = clamp((top + bottom) * 0.5 + 0.007, 0.395, 0.475);
  const pixels = renderer.gl ? (smallDevice ? 1720000 : 3370000) : 1240000;
  const d = min(smallDevice ? 2.65 : 2, max(devicePixelRatio, 1.18), sqrt(pixels / (w * h))) * quality;
  renderer.resize(max(1, Math.round(w * d)), max(1, Math.round(h * d)));
  dirty = true;
  prev = 0;
}
function useFallback() {
  if (renderer && !renderer.gl) return;
  const fresh = canvas.cloneNode(false);
  canvas.replaceWith(fresh);
  canvas = fresh;
  renderer = createFallback(canvas, data);
  size();
}
function boot() {
  data = generateCloud();
  try {
    renderer = createGPU(canvas, data, smallDevice);
    size();
    renderer.draw(state);
    if (renderer.gl.getError() !== renderer.gl.NO_ERROR) throw Error('GPU initial draw failed');
    canvas.addEventListener('webglcontextlost', (ev) => {
      ev.preventDefault();
      useFallback();
    });
  } catch (err) {
    console.warn('Using the lightweight renderer.', err.message);
    useFallback();
    renderer.draw(state);
  }
  root.classList.remove('loading');
  auto(spin);
  refreshMorph();
  if (smallDevice && innerHeight > innerWidth * 1.76 && innerHeight > 710) {
    setTimeout(() => {
      if (!contacts.size && !flight && !noticeId) tell('touch');
    }, 780);
  }
  request = requestAnimationFrame(tick);
}
// Continuous motion is driven by elapsed time. Geometry is unchanged when
// the resolution steps down in response to sustained missed frames.
function tick(now) {
  if (document.hidden) {
    request = 0;
    return;
  }
  request = requestAnimationFrame(tick);
  if (resizeQueued) {
    resizeQueued = false;
    size();
  }
  if (prev && now - prev < 1000 / 66) return;
  const ms = prev ? now - prev : 16;
  prev = now;
  const dt = min(0.07, ms * 0.001);
  if (reduce.matches && !spin && !dirty && !flight && abs(zoomGoal - state.zoom) < 0.0001) return;
  if (!reduce.matches || spin) state.time += dt;
  state.static = reduce.matches;
  if (!contacts.size) {
    if (spin) state.yaw += dt * 0.146;
    else if (abs(velocity) > 0.001) {
      state.yaw += velocity * dt;
      velocity *= exp(-5.3 * dt);
    }
  }
  if (flight) {
    flight.elapsed += dt;
    const u = min(1, flight.elapsed / flight.duration);
    state.spread = lerp(flight.from, flight.to, 0.45 * u + 0.55 * ease(u));
    if (u === 1) {
      state.spread = flight.to;
      flight = null;
    }
    refreshMorph();
  }
  state.zoom = lerp(state.zoom, zoomGoal, reduce.matches ? 1 : 1 - exp(-dt * 14));
  if (abs(state.zoom - zoomGoal) < 0.0008) state.zoom = zoomGoal;
  const percent = Math.round(100 * state.zoom) + '%';
  if ($('value').textContent !== percent) $('value').textContent = percent;
  $('smaller').disabled = zoomGoal < 0.551;
  $('bigger').disabled = zoomGoal > 2.449;
  renderer.draw(state);
  dirty = false;
  if (renderer.gl && !reduce.matches && now - lastScaleChange > 2400) {
    if (ms > 37) {
      slowFrames++;
      goodFrames = 0;
    } else {
      slowFrames = max(0, slowFrames - 1);
      goodFrames = ms < 20 ? goodFrames + 1 : 0;
    }
    if ((slowFrames > 21 && quality > 0.66) || (goodFrames > 300 && quality < 0.99)) {
      quality = clamp(quality * (slowFrames > 21 ? 0.8 : 1.14), 0.65, 1);
      resizeQueued = true;
      slowFrames = 0;
      goodFrames = 0;
      lastScaleChange = now;
    }
  }
}
function freshGesture() {
  const [a, b] = contacts.values();
  if (!a) {
    gesture = null;
    return;
  }
  gesture = { x: a.x, y: a.y, start: performance.now(), moved: false };
  if (b) {
    gesture.gap = max(1, hypot(b.x - a.x, b.y - a.y));
    gesture.zoom = zoomGoal;
  }
}
stage.addEventListener('pointerdown', (ev) => {
  if (ev.pointerType === 'mouse' && ev.button !== 0) return;
  ev.preventDefault();
  stage.setPointerCapture(ev.pointerId);
  contacts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY, time: ev.timeStamp });
  velocity = 0;
  freshGesture();
  stage.classList.add('drag');
});
stage.addEventListener('pointermove', (ev) => {
  const a = contacts.get(ev.pointerId);
  if (!a) return;
  ev.preventDefault();
  const dx = ev.clientX - a.x,
    dy = ev.clientY - a.y,
    elapsed = max(5, ev.timeStamp - a.time);
  a.x = ev.clientX;
  a.y = ev.clientY;
  a.time = ev.timeStamp;
  if (contacts.size >= 2) {
    const [first, second] = contacts.values();
    const len = hypot(second.x - first.x, second.y - first.y);
    updateZoom((gesture.zoom * len) / gesture.gap);
    state.zoom = zoomGoal;
    velocity = 0;
  } else {
    if (!gesture.moved && hypot(a.x - gesture.x, a.y - gesture.y) < 2) return;
    if (!gesture.moved) auto(false);
    gesture.moved = true;
    const u = clamp(min(stage.clientWidth, stage.clientHeight), 310, 960);
    const turn = (dx * 5.8) / u;
    state.yaw += turn;
    state.pitch = clamp(state.pitch + (dy * 2.24) / u, -0.24, 1.23);
    velocity = reduce.matches ? 0 : lerp(velocity, clamp((turn * 1000) / elapsed, -3.9, 3.9), 0.42);
    dirty = true;
  }
});
let lastTap = null;
function release(ev) {
  if (!contacts.has(ev.pointerId)) return;
  const contact = contacts.get(ev.pointerId);
  if (!gesture.moved && contacts.size === 1 && !userMotion && ev.type === 'pointerup') {
    if (lastTap && ev.timeStamp - lastTap.time < 325 && hypot(ev.clientX - lastTap.x, ev.clientY - lastTap.y) < 28) {
      toggle();
      lastTap = null;
    } else lastTap = { x: ev.clientX, y: ev.clientY, time: ev.timeStamp };
  } else lastTap = null;
  if (ev.timeStamp - contact.time > 72 || ev.type !== 'pointerup') velocity = 0;
  if (contacts.size > 1) userMotion = true;
  contacts.delete(ev.pointerId);
  freshGesture();
  if (!contacts.size) {
    userMotion = false;
    stage.classList.remove('drag');
  }
}
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) stage.addEventListener(event, release);
stage.addEventListener(
  'wheel',
  (ev) => {
    ev.preventDefault();
    const k = ev.deltaMode === 1 ? 18 : ev.deltaMode === 2 ? 200 : 1;
    updateZoom(zoomGoal * exp(-clamp(ev.deltaY * k, -200, 200) * (ev.ctrlKey ? 0.006 : 0.00132)));
  },
  { passive: false }
);
stage.addEventListener('contextmenu', (ev) => ev.preventDefault());
for (const name of ['gesturestart', 'gesturechange', 'gestureend'])
  stage.addEventListener(name, (ev) => ev.preventDefault(), { passive: false });

$('spin').onclick = () => auto(!spin);
$('smaller').onclick = () => updateZoom(zoomGoal - 0.15);
$('bigger').onclick = () => updateZoom(zoomGoal + 0.15);
$('value').onclick = () => updateZoom(1);
$('reset').onclick = reset;
$('burst').onclick = toggle;
range.oninput = () => {
  flight = null;
  state.spread = +range.value / 1000;
  dirty = true;
  refreshMorph();
};
document.querySelectorAll('.swatch').forEach((btn) => (btn.onclick = () => palette(+btn.dataset.theme)));
function setImmersive(on) {
  root.classList.toggle('clean', on);
  $('full').setAttribute('aria-pressed', String(on));
  resizeQueued = true;
}
async function fullscreen() {
  if (root.classList.contains('clean')) {
    setImmersive(false);
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
    return;
  }
  setImmersive(true);
  try {
    await document.documentElement.requestFullscreen();
  } catch {}
}
$('full').onclick = $('restore').onclick = fullscreen;
document.addEventListener('fullscreenchange', () => setImmersive(!!document.fullscreenElement));
async function save() {
  if ($('save').disabled || !renderer) return;
  $('save').disabled = true;
  try {
    // Capture the visible frame, preserving its angle, zoom and morph position.
    renderer.draw(state);
    let output = canvas;
    if (abs(canvas.width / canvas.height - state.aspect) > 0.003) {
      output = document.createElement('canvas');
      output.width = Math.round(sqrt(canvas.width * canvas.height * state.aspect));
      output.height = Math.round(output.width / state.aspect);
      output.getContext('2d', { alpha: false }).drawImage(canvas, 0, 0, output.width, output.height);
    }
    const blob = await new Promise((resolve) => output.toBlob(resolve, 'image/png'));
    if (!blob) throw Error('Empty canvas');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.download = 'Starlit-Noel-' + (state.spread > 0.5 ? 'Galaxy' : 'Tree') + '.png';
    a.href = url;
    document.body.append(a);
    a.click();
    a.remove();
    tell('saved');
    setTimeout(() => URL.revokeObjectURL(url), 90000);
  } catch {
    tell('error');
  } finally {
    $('save').disabled = false;
  }
}
$('save').onclick = save;
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  const key = e.key.toLowerCase();
  if (e.target === range && ['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'home', 'end'].includes(key)) return;
  if ((key === ' ' || key === 'enter') && e.target.closest('button:focus-visible')) return;
  if (e.repeat && !['arrowleft', 'arrowright', 'arrowup', 'arrowdown', '=', '+', '-'].includes(key)) return;
  switch (key) {
    case 'arrowleft':
    case 'arrowright':
      auto(false);
      state.yaw += key === 'arrowleft' ? -0.135 : 0.135;
      break;
    case 'arrowup':
    case 'arrowdown':
      auto(false);
      state.pitch = clamp(state.pitch + (key === 'arrowup' ? -0.07 : 0.07), -0.24, 1.23);
      break;
    case '=':
    case '+':
      updateZoom(zoomGoal + 0.1);
      break;
    case '-':
      updateZoom(zoomGoal - 0.1);
      break;
    case 'enter':
      toggle();
      break;
    case ' ':
      auto(!spin);
      break;
    case 'f':
      fullscreen();
      break;
    case 'escape':
      if (root.classList.contains('clean')) fullscreen();
      break;
    case 's':
      save();
      break;
    case 'r':
      reset();
      break;
    case '1':
    case '2':
    case '3':
      palette(+key - 1);
      break;
    default:
      return;
  }
  e.preventDefault();
  dirty = true;
});
window.addEventListener('resize', () => {
  resizeQueued = true;
});
window.addEventListener('blur', () => {
  contacts.clear();
  velocity = 0;
  userMotion = false;
  stage.classList.remove('drag');
});
document.addEventListener('visibilitychange', () => {
  prev = 0;
  if (document.hidden) {
    cancelAnimationFrame(request);
    request = 0;
  } else if (!request && renderer) {
    dirty = true;
    request = requestAnimationFrame(tick);
  }
});
reduce.addEventListener?.('change', () => {
  auto(!reduce.matches);
  dirty = true;
});
/* PREVIEW_HOOK */
boot();
