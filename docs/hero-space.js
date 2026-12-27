/* Hero background: a slow, drifting starfield drawn on a canvas behind the hero.
   Decorative only. Draws one still frame when the user prefers reduced motion,
   and stops animating while the hero is off screen or the tab is hidden. */
(function () {
  var canvas = document.querySelector('.hero-space');
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext('2d');
  var hero = canvas.parentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  var stars = [];
  var shooting = null;
  var w = 0, h = 0, dpr = 1;
  var visible = true;
  var raf = 0;
  var last = 0;

  // Three depth layers: far stars are small, dim and slow; near ones bigger and faster.
  var LAYERS = [
    { share: 0.62, size: [0.6, 1.1], speed: 3,  alpha: [0.45, 0.8] },
    { share: 0.28, size: [1.0, 1.6], speed: 7,  alpha: [0.65, 0.95] },
    { share: 0.10, size: [1.4, 2.2], speed: 13, alpha: [0.85, 1] }
  ];
  // Mostly white, a few tinted with the site accent or a cool cyan.
  var TINTS = ['236,236,239', '236,236,239', '236,236,239', '154,168,255', '103,212,232'];

  function rand(a, b) { return a + Math.random() * (b - a); }

  function makeStar(layer, x) {
    var L = LAYERS[layer];
    return {
      layer: layer,
      x: x === undefined ? Math.random() * w : x,
      y: Math.random() * h,
      r: rand(L.size[0], L.size[1]),
      a: rand(L.alpha[0], L.alpha[1]),
      speed: L.speed * rand(0.8, 1.2),
      tw: rand(0.4, 1.6),          // twinkle rate
      ph: Math.random() * Math.PI * 2,
      tint: TINTS[(Math.random() * TINTS.length) | 0]
    };
  }

  function resize() {
    var rect = hero.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = Math.max(1, rect.width);
    h = Math.max(1, rect.height);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Density scales with area, capped so large screens stay cheap.
    var total = Math.min(700, Math.round((w * h) / 1500));
    stars = [];
    LAYERS.forEach(function (L, i) {
      var n = Math.round(total * L.share);
      for (var k = 0; k < n; k++) stars.push(makeStar(i));
    });
    draw(0, 0);
  }

  function maybeShoot(t) {
    if (shooting || Math.random() > 0.0025) return;
    var angle = rand(0.25, 0.5); // shallow, heading down-right
    shooting = {
      x: rand(-0.1, 0.6) * w,
      y: rand(0, 0.45) * h,
      vx: Math.cos(angle) * 520,
      vy: Math.sin(angle) * 520,
      life: 0,
      max: rand(0.7, 1.1)
    };
  }

  function draw(t, dt) {
    ctx.clearRect(0, 0, w, h);
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      if (dt) {
        s.x -= s.speed * dt;
        if (s.x < -2) stars[i] = s = makeStar(s.layer, w + 2);
      }
      var twinkle = 0.75 + 0.25 * Math.sin(t * s.tw + s.ph);
      ctx.fillStyle = 'rgba(' + s.tint + ',' + (s.a * twinkle).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    if (shooting && dt) {
      var m = shooting;
      m.life += dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      var fade = Math.sin(Math.min(1, m.life / m.max) * Math.PI);
      var tx = m.x - m.vx * 0.18, ty = m.y - m.vy * 0.18;
      var g = ctx.createLinearGradient(m.x, m.y, tx, ty);
      g.addColorStop(0, 'rgba(236,236,239,' + (0.9 * fade).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(236,236,239,0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      if (m.life >= m.max) shooting = null;
    }
  }

  function frame(now) {
    raf = 0;
    if (!visible || document.hidden || reduce.matches) return;
    var t = now / 1000;
    var dt = last ? Math.min(0.05, t - last) : 0;
    last = t;
    maybeShoot(t);
    draw(t, dt);
    raf = requestAnimationFrame(frame);
  }

  function start() {
    if (raf || reduce.matches) return;
    last = 0;
    raf = requestAnimationFrame(frame);
  }

  resize();
  canvas.classList.add('is-ready');
  start();

  var resizeTimer;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { resize(); start(); }, 150);
  });
  document.addEventListener('visibilitychange', start);
  if (reduce.addEventListener) reduce.addEventListener('change', function () { draw(0, 0); start(); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (visible) start();
    }).observe(hero);
  }
})();
