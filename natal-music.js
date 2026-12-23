(() => {
  'use strict';

  const audio = document.getElementById('natalMusic');
  const toggle = document.getElementById('natalMusicToggle');
  const label = document.getElementById('natalMusicLabel');
  if (!audio || !toggle || !label) return;

  // O áudio fica fora do preloader e continua depois da abertura.
  audio.loop = true;
  audio.volume = 0.45;
  audio.muted = false;
  let userPaused = false;
  let started = false;
  let waitingForGesture = false;
  let failed = false;
  let playAttempt = 0;

  function syncButton() {
    const on = !audio.paused && !audio.ended;
    const text = on ? 'Pausar música'
      : failed ? 'Tentar música'
      : started ? 'Retomar música' : 'Ativar música';
    toggle.hidden = !started;
    toggle.dataset.playing = on ? 'true' : 'false';
    label.textContent = text;
    toggle.setAttribute('aria-label', text);
    toggle.title = text;
  }

  function removeGestureListeners() {
    if (!waitingForGesture) return;
    waitingForGesture = false;
    document.removeEventListener('pointerdown', onGesture, true);
    document.removeEventListener('pointerup', onGesture, true);
    document.removeEventListener('touchend', onGesture, true);
    document.removeEventListener('click', onGesture, true);
    document.removeEventListener('keydown', onGesture, true);
  }

  function onGesture(event) {
    if (!event.isTrusted || userPaused || toggle.contains(event.target)) return;
    if (event.type === 'keydown' && !['Enter', ' '].includes(event.key)) return;
    if (event.type === 'pointerdown' && event.pointerType !== 'mouse') return;
    if (event.type === 'pointerup' && event.pointerType === 'mouse') return;
    if (!audio.paused) return;
    // Usa apenas uma interação real do visitante, sem tela de confirmação.
    // No celular, pointerup/touchend permitem tentar antes do evento click.
    tryPlay();
  }

  function waitForGesture() {
    if (waitingForGesture || userPaused) return;
    waitingForGesture = true;
    document.addEventListener('pointerdown', onGesture, true);
    document.addEventListener('pointerup', onGesture, true);
    document.addEventListener('touchend', onGesture, true);
    document.addEventListener('click', onGesture, true);
    document.addEventListener('keydown', onGesture, true);
  }

  function playFailed(error, id) {
    if (id !== playAttempt || userPaused) return;
    if (error && (error.name === 'NotAllowedError' || error.name === 'AbortError')) {
      failed = false;
      waitForGesture();
    } else {
      failed = true;
      removeGestureListeners();
    }
    syncButton();
  }

  function tryPlay() {
    if (userPaused) return;
    const id = ++playAttempt;
    failed = false;
    try {
      const request = audio.play();
      if (request && typeof request.then === 'function') {
        request.then(() => {
          if (id !== playAttempt || userPaused) return;
          if (!audio.paused) {
            started = true;
            removeGestureListeners();
          }
          syncButton();
        }, (error) => playFailed(error, id));
      }
      syncButton();
    } catch (error) {
      playFailed(error, id);
    }
  }

  audio.addEventListener('playing', () => {
    started = true;
    failed = false;
    removeGestureListeners();
    syncButton();
  });
  audio.addEventListener('play', syncButton);
  audio.addEventListener('pause', syncButton);
  audio.addEventListener('error', () => {
    failed = true;
    removeGestureListeners();
    syncButton();
  });

  toggle.addEventListener('click', () => {
    if (!audio.paused) {
      userPaused = true;
      playAttempt++;
      audio.autoplay = false;
      removeGestureListeners();
      audio.pause();
      syncButton();
      return;
    }

    userPaused = false;
    if (audio.error) audio.load();
    tryPlay();
  });

  syncButton();

  // A tentativa automática ocorre antes de o script da animação de Natal iniciar.
  // Se o navegador recusar, a primeira interação do usuário pode liberar o áudio.
  audio.autoplay = true;
  waitForGesture();
  tryPlay();
})();
