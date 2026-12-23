(() => {
  'use strict';

  // Efeito decorativo independente: não modifica o scroll nem os elementos do site.
  const canvas = document.getElementById('natalSnow');
  if (!canvas || typeof canvas.getContext !== 'function') return;
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const random = (min, max) => min + Math.random() * (max - min);
  const TAU = Math.PI * 2;
  let width = 0;
  let height = 0;
  let flakes = [];
  let raf = null;
  let previous = null;
  let elapsed = 0;

  function makeFlake(initial) {
    // Três profundidades: pontinhos distantes, neve média e alguns flocos maiores.
    const depth = Math.random();
    const radius = depth < 0.48 ? random(0.6, 1.15)
      : depth < 0.87 ? random(1.05, 2.05) : random(2.0, 3.15);
    return {
      x: random(-12, width + 12),
      y: initial ? random(-12, height + 12) : random(-30, -4),
      radius,
      speed: random(19, 35) + radius * 9,
      opacity: depth < 0.48 ? random(0.28, 0.50) : random(0.48, 0.85),
      phase: random(0, TAU),
      frequency: random(0.28, 0.85),
      drift: random(-9, 11),
      sway: random(5, 13),
      detailed: depth > 0.94,
      angle: random(0, TAU),
      spin: random(-0.25, 0.25)
    };
  }

  function resize() {
    const oldWidth = width;
    const oldHeight = height;
    width = canvas.clientWidth || window.innerWidth;
    height = canvas.clientHeight || window.innerHeight;
    if (!width || !height) return;

    // Limita o custo de renderização em telas de alta densidade e no celular.
    const dpr = clamp(window.devicePixelRatio || 1, 1, 1.75);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const count = clamp(Math.round(width * height / 12000), 30, 110);
    if (oldWidth && oldHeight) {
      for (const flake of flakes) {
        flake.x *= width / oldWidth;
        flake.y *= height / oldHeight;
      }
      if (flakes.length > count) flakes.length = count;
    }
    while (flakes.length < count) flakes.push(makeFlake(true));
  }

  function canAnimate() {
    return !reducedMotion.matches
      && !document.hidden
      && !document.body.classList.contains('natal-preloader-active');
  }

  function stop() {
    if (raf !== null) cancelAnimationFrame(raf);
    raf = null;
    previous = null;
    ctx.clearRect(0, 0, width, height);
  }

  function drawFlake(flake) {
    ctx.globalAlpha = flake.opacity;
    if (flake.detailed) {
      // Poucos cristais de seis pontas entre a neve fina.
      ctx.save();
      ctx.translate(flake.x, flake.y);
      ctx.rotate(flake.angle);
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 0.65;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let arm = 0; arm < 6; arm++) {
        const a = arm * Math.PI / 3;
        const dx = Math.cos(a), dy = Math.sin(a);
        const r = flake.radius * 1.45;
        ctx.moveTo(0, 0);
        ctx.lineTo(dx * r, dy * r);
        const branch = r * 0.58;
        const b = r * 0.76;
        ctx.moveTo(dx * branch, dy * branch);
        ctx.lineTo(Math.cos(a - 0.32) * b, Math.sin(a - 0.32) * b);
        ctx.moveTo(dx * branch, dy * branch);
        ctx.lineTo(Math.cos(a + 0.32) * b, Math.sin(a + 0.32) * b);
      }
      ctx.stroke();
      ctx.restore();
      return;
    }
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(flake.x, flake.y, flake.radius, 0, TAU);
    ctx.fill();
  }

  function frame(now) {
    raf = null;
    if (!canAnimate()) { stop(); return; }
    const dt = previous === null ? 0 : Math.min((now - previous) / 1000, 0.05);
    previous = now;
    elapsed += dt;
    ctx.clearRect(0, 0, width, height);

    for (let i = 0; i < flakes.length; i++) {
      let f = flakes[i];
      // A brisa varia suavemente, sem mudanças bruscas nem repetição visível.
      f.x += (f.drift + Math.sin(elapsed * f.frequency + f.phase) * f.sway) * dt;
      f.y += f.speed * dt;
      f.angle += f.spin * dt;

      if (f.x < -16) f.x = width + 16;
      else if (f.x > width + 16) f.x = -16;

      // Quando sai pela parte de baixo, um novo floco reaparece acima da tela.
      // Não existe fim da animação: a neve continua enquanto o site está aberto.
      if (f.y > height + 16) f = flakes[i] = makeFlake(false);
      drawFlake(f);
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(frame);
  }

  function sync() {
    if (!canAnimate()) { stop(); return; }
    if (!width || !height) resize();
    if (raf === null && width && height) raf = requestAnimationFrame(frame);
  }

  window.addEventListener('resize', () => { resize(); sync(); }, { passive: true });
  document.addEventListener('visibilitychange', sync);
  if (typeof reducedMotion.addEventListener === 'function') {
    reducedMotion.addEventListener('change', sync);
  } else if (typeof reducedMotion.addListener === 'function') {
    reducedMotion.addListener(sync);
  }
  // A neve aparece quando o preloader natalino termina, sem competir com a árvore.
  if (typeof MutationObserver === 'function') {
    const observer = new MutationObserver(sync);
    observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  }
  resize();
  sync();
})();
