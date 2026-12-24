// Keep playback independent of the scene, including reduced-motion and Canvas modes.
function connectSoundtrack() {
  const player = document.getElementById('soundtrack');
  const button = document.getElementById('music');
  let waitingForGesture = true;
  let resumeOnReturn = false;
  let playRequested = false;

  function reflectPlayback() {
    const active = !player.paused && !player.error;
    button.setAttribute('aria-pressed', String(active));
    button.title = active ? '暂停音乐' : '播放音乐';
  }

  function start() {
    if (document.hidden || !player.paused) return;
    waitingForGesture = false;
    playRequested = true;
    // Call play directly in the gesture handler for mobile media policies.
    const promise = player.play();
    promise?.catch((error) => {
      if (error.name === 'NotAllowedError') waitingForGesture = true;
      reflectPlayback();
    });
  }

  function firstTouch(event) {
    if (!waitingForGesture || button.contains(event.target)) return;
    if (event.type === 'pointerup' && event.button !== 0) return;
    start();
  }

  button.addEventListener('click', () => {
    waitingForGesture = false;
    resumeOnReturn = false;
    if (player.paused) start();
    else {
      playRequested = false;
      player.pause();
    }
    reflectPlayback();
  });
  document.addEventListener('pointerup', firstTouch, true);
  document.addEventListener('click', firstTouch, true);
  document.addEventListener('keydown', (event) => {
    if (!event.repeat && ['Enter', ' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
      firstTouch(event);
    }
  });
  for (const name of ['playing', 'pause', 'error']) player.addEventListener(name, reflectPlayback);

  // Some WebKit media backends seek to zero at the loop boundary but
  // leave playback paused. Resume only when the listener kept music on.
  player.addEventListener('seeked', () => {
    if (playRequested && !resumeOnReturn && player.paused && player.currentTime < 0.05) start();
  });

  function suspend() {
    if (!player.paused) {
      resumeOnReturn = true;
      player.pause();
    }
  }
  function resume() {
    if (resumeOnReturn && !document.hidden) {
      resumeOnReturn = false;
      start();
    }
  }
  document.addEventListener('visibilitychange', () => document.hidden ? suspend() : resume());
  window.addEventListener('pagehide', suspend);
  window.addEventListener('pageshow', resume);
}
connectSoundtrack();
