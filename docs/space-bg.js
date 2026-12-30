/* Page background: a slow, drifting starfield on a fixed canvas behind the whole page.
   Three depth layers drift left and shift at different rates as the page scrolls,
   so the sections appear to float over deep space. Decorative only: draws one still
   frame when the user prefers reduced motion, and stops while the tab is hidden. */
(function () {
  var canvas = document.querySelector('.space-bg');
  if (!canvas || !canvas.getContext) return;
  // Only draw when the stylesheet has made the canvas a fixed background layer.
  // A stale cached style.css would otherwise leave it in the page flow, above the menu.
  if (getComputedStyle(canvas).position !== 'fixed') {
    canvas.style.display = 'none';
    return;
  }
  var ctx = canvas.getContext('2d');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  var stars = [];
  var shooting = null;
  var w = 0, h = 0, dpr = 1;
  var raf = 0;
  var last = 0;
  var clock = 0;

  // Far stars are small, dim and slow; near ones bigger, brighter and faster.
  // `scroll` is how far a layer moves per pixel of page scroll (parallax).
  var LAYERS = [
    { share: 0.6,  size: [0.7, 1.2], speed: 3,  alpha: [0.55, 0.9], scroll: 0.03 },
    { share: 0.3,  size: [1.1, 1.8], speed: 7,  alpha: [0.75, 1],   scroll: 0.07 },
    { share: 0.1,  size: [1.6, 2.5], speed: 13, alpha: [0.9, 1],    scroll: 0.14 }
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
    // The canvas is 100lvh tall, so mobile URL-bar show/hide doesn't change its size.
    var rect = canvas.getBoundingClientRect();
    var nw = Math.max(1, rect.width), nh = Math.max(1, rect.height);
    if (nw === w && nh === h) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = nw;
    h = nh;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Density scales with area, capped so large screens stay cheap.
    var total = Math.min(800, Math.round((w * h) / 1400));
    stars = [];
    LAYERS.forEach(function (L, i) {
      var n = Math.round(total * L.share);
      for (var k = 0; k < n; k++) stars.push(makeStar(i));
    });
  }

  function maybeShoot() {
    if (shooting || Math.random() > 0.002) return;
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

  // Dim stars behind the content column so text stays calm; full brightness at the edges.
  // The column width comes from the canvas's data-column (default 1080, the whole width on phones).
  var column = parseFloat(canvas.getAttribute('data-column')) || 1080;
  function edgeFade(x) {
    var c = w / 2, half = Math.min(column / 2, c);
    // Wide layouts have open space inside the container; a narrow reading column is text edge to edge.
    var start = column < 1000 ? half * 0.95 : half * 0.55;
    var span = column < 1000 ? 150 : half * 0.6;
    var t = (Math.abs(x - c) - start) / span;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    var floor = w < 760 ? 0.45 : 0.2; // phones have no empty edges, so dim less
    return floor + (1 - floor) * t * t * (3 - 2 * t);
  }

  function draw(dt) {
    var scrollY = window.scrollY || 0;
    ctx.clearRect(0, 0, w, h);
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      if (dt) {
        s.x -= s.speed * dt;
        if (s.x < -3) stars[i] = s = makeStar(s.layer, w + 3);
      }
      var y = (s.y - scrollY * LAYERS[s.layer].scroll) % h;
      if (y < 0) y += h;
      var twinkle = 0.75 + 0.25 * Math.sin(clock * s.tw + s.ph);
      ctx.fillStyle = 'rgba(' + s.tint + ',' + (s.a * twinkle * edgeFade(s.x)).toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(s.x, y, s.r, 0, Math.PI * 2);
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
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      if (m.life >= m.max) shooting = null;
    }
  }

  function frame(now) {
    raf = 0;
    if (document.hidden || reduce.matches) return;
    var t = now / 1000;
    var dt = last ? Math.min(0.05, t - last) : 0;
    last = t;
    clock += dt;
    maybeShoot();
    draw(dt);
    raf = requestAnimationFrame(frame);
  }

  function start() {
    if (raf || reduce.matches) return;
    last = 0;
    raf = requestAnimationFrame(frame);
  }

  resize();
  draw(0);
  canvas.classList.add('is-ready');
  start();

  var resizeTimer;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { resize(); draw(0); start(); }, 150);
  });
  document.addEventListener('visibilitychange', start);
  if (reduce.addEventListener) reduce.addEventListener('change', function () { draw(0); start(); });
})();
