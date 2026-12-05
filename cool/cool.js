/* The loud version: a point cloud that is read in an order you choose, three small
   hands-on demos, and a terminal. No libraries; everything is drawn on 2D canvases. */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function isZh() { return root.dataset.lang === 'zh'; }
  function t(en, zh) { return isZh() ? zh : en; }

  // ------------------------------------------------------------------ language
  var langListeners = [];
  var langButtons = document.querySelectorAll('[data-set-lang]');
  function setLanguage(lang, remember) {
    lang = lang === 'zh' ? 'zh' : 'en';
    root.dataset.lang = lang;
    root.lang = lang === 'zh' ? 'zh-Hant-TW' : 'en';
    langButtons.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.setLang === lang)); });
    if (remember) { try { localStorage.setItem('site-lang', lang); } catch (_) {} }
    langListeners.forEach(function (fn) { fn(); });
  }
  langButtons.forEach(function (b) { b.addEventListener('click', function () { setLanguage(b.dataset.setLang, true); }); });

  // -------------------------------------------------------------------- colour
  // One ramp for the whole page: position in the reading order, early → late.
  var STOPS = [[91, 124, 255], [47, 227, 197], [255, 228, 92]];
  function rampRGB(u) {
    u = Math.max(0, Math.min(1, u)) * (STOPS.length - 1);
    var i = Math.min(STOPS.length - 2, Math.floor(u)), f = u - i, a = STOPS[i], b = STOPS[i + 1];
    return [Math.round(a[0] + (b[0] - a[0]) * f), Math.round(a[1] + (b[1] - a[1]) * f), Math.round(a[2] + (b[2] - a[2]) * f)];
  }
  function ramp(u, alpha) {
    var c = rampRGB(u);
    return alpha === undefined ? 'rgb(' + c.join(',') + ')' : 'rgba(' + c.join(',') + ',' + alpha + ')';
  }
  var RAMP = []; for (var ri = 0; ri < 48; ri++) RAMP.push(ramp(ri / 47));
  var PAPER = '#eef2ff', DIM = 'rgba(147,160,207,0.5)', LINE = 'rgba(147,160,207,0.24)', LOST = '#ff6b8f';
  var LABEL_FONT = '"IBM Plex Mono","Noto Sans TC","PingFang TC","Microsoft JhengHei",monospace';

  function fit(canvas) {
    var w = canvas.clientWidth, h = canvas.clientHeight;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    }
    var ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx: ctx, w: w, h: h };
  }
  function onResize(el, fn) {
    if ('ResizeObserver' in window) new ResizeObserver(function () { fn(); }).observe(el);
    else window.addEventListener('resize', fn);
  }
  function setPressed(buttons, active) {
    buttons.forEach(function (b) { b.setAttribute('aria-pressed', String(b === active)); });
  }

  // ---------------------------------------------------------------- hero cloud
  (function cloud() {
    var canvas = document.getElementById('cloud');
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext('2d');
    var W = 0, H = 0, dpr = 1, N = 0;
    var X, Y, Z, SX, SY, SZ, DELAY, PX, PY, PS;   // targets, scatter starts, projections
    var byRank = {}, mode = 'stroke';
    var tIntro = 0, tScan = 0, visible = true, raf = 0, built = false;
    var rotX = 0, rotY = 0, tgtX = 0, tgtY = 0, hasPointer = false;
    var lastW = 0, lastH = 0;

    function fontFor(kind, size) {
      return kind === 'cjk'
        ? '700 ' + size + 'px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif'
        : '800 ' + size + 'px "Unbounded","Arial Black","Helvetica Neue",sans-serif';
    }

    function build() {
      W = canvas.clientWidth; H = canvas.clientHeight;
      if (!W || !H) return;
      lastW = W; lastH = H;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);

      var narrow = W < 720;
      var lines = narrow
        ? [{ s: 'Sheng-Wei', k: 'lat' }, { s: 'Chan', k: 'lat' }, { s: '詹盛惟', k: 'cjk' }]
        : [{ s: 'Sheng-Wei Chan', k: 'lat' }, { s: '詹盛惟', k: 'cjk' }];
      var off = document.createElement('canvas');
      off.width = W; off.height = H;
      var o = off.getContext('2d', { willReadFrequently: true });
      var gutter = Math.max(20, Math.min(72, W * 0.05));
      // Leave room at the sides: the cloud turns in 3D and the near edge swings outwards.
      var maxW = (W - gutter * 2) * (narrow ? 0.94 : 0.88);
      // The name sits in the space between the top bar and the copy at the bottom of the hero.
      var copy = document.querySelector('.hero-copy');
      var avTop = 76, avBottom = (copy ? copy.offsetTop : H * 0.7) - 30, avH = Math.max(140, avBottom - avTop);

      // One size for the Latin lines (fit the widest). The Chinese name is set much larger,
      // so its strokes stay readable as points; then the whole block is fitted to the height.
      var widest = 0;
      lines.forEach(function (l) { if (l.k === 'lat') { o.font = fontFor('lat', 100); widest = Math.max(widest, o.measureText(l.s).width); } });
      var sLat = Math.min(maxW / widest * 100, 200);
      o.font = fontFor('cjk', 100);
      var cjkFit = maxW / o.measureText('詹盛惟').width * 100;
      var sCjk = narrow ? cjkFit : Math.min(sLat * 2.1, cjkFit);
      var total = 0;
      lines.forEach(function (l) { total += (l.k === 'lat' ? sLat * 1.08 : sCjk * 1.28); });
      var k = Math.min(1, avH * 0.94 / total); sLat *= k; sCjk *= k; total *= k;
      var top = avTop + (avH - total) / 2;

      o.fillStyle = '#fff'; o.textBaseline = 'alphabetic';
      var y = top, bands = [];
      lines.forEach(function (l) {
        var size = l.k === 'lat' ? sLat : sCjk;
        y += size * (l.k === 'lat' ? 0.86 : 1.02);
        o.font = fontFor(l.k, size);
        o.fillText(l.s, gutter, y);
        bands.push(y + size * 0.2);
        y += size * (l.k === 'lat' ? 0.22 : 0.26);
      });

      var data = o.getImageData(0, 0, W, H).data;
      var target = narrow ? 7000 : 14000, step = narrow ? 2 : 3, list;
      for (;;) {
        list = [];
        for (var py = 0; py < H; py += step) {
          for (var px = 0; px < W; px += step) {
            if (data[(py * W + px) * 4 + 3] > 140) list.push(px, py);
          }
        }
        if (list.length / 2 <= target || step > 9) break;
        step++;
      }
      N = list.length / 2;
      if (!N) return;

      X = new Float32Array(N); Y = new Float32Array(N); Z = new Float32Array(N);
      SX = new Float32Array(N); SY = new Float32Array(N); SZ = new Float32Array(N);
      DELAY = new Float32Array(N); PX = new Float32Array(N); PY = new Float32Array(N); PS = new Float32Array(N);
      var depth = Math.min(W, H) * 0.03, IX = new Int32Array(N), IY = new Int32Array(N), LN = new Uint8Array(N);
      for (var i = 0; i < N; i++) {
        var qx = list[i * 2], qy = list[i * 2 + 1];
        IX[i] = qx / step; IY[i] = qy / step;
        var ln = 0; while (ln < bands.length - 1 && qy > bands[ln]) ln++;
        LN[i] = ln;
        X[i] = qx - W / 2; Y[i] = qy - H / 2; Z[i] = (Math.random() - 0.5) * depth;
        var ang = Math.random() * Math.PI * 2, rad = Math.max(W, H) * (0.35 + Math.random() * 0.6);
        SX[i] = Math.cos(ang) * rad; SY[i] = Math.sin(ang) * rad * 0.7; SZ[i] = (Math.random() - 0.5) * 900;
        DELAY[i] = Math.random() * 420;
      }

      // --- three reading orders over the same points
      var idx = []; for (i = 0; i < N; i++) idx.push(i);
      var raster = idx.slice().sort(function (a, b) { return IY[a] - IY[b] || IX[a] - IX[b]; });
      var snake = [], rowStart = 0, flip = false;
      for (i = 1; i <= N; i++) {
        if (i === N || IY[raster[i]] !== IY[raster[rowStart]]) {
          var row = raster.slice(rowStart, i); if (flip) row.reverse();
          for (var r = 0; r < row.length; r++) snake.push(row[r]);
          rowStart = i; flip = !flip;
        }
      }
      // Along the strokes: walk to an unvisited neighbour, preferring to keep the current direction.
      var cols = Math.ceil(W / step) + 2, grid = new Map();
      for (i = 0; i < N; i++) grid.set(IY[i] * cols + IX[i], i);
      var seen = new Uint8Array(N), stroke = [];
      var starts = idx.slice().sort(function (a, b) { return LN[a] - LN[b] || IX[a] - IX[b] || IY[a] - IY[b]; });
      var sp = 0, cur = -1, dx = 1, dy = 0;
      while (stroke.length < N) {
        if (cur < 0) { while (seen[starts[sp]]) sp++; cur = starts[sp]; dx = 1; dy = 0; }
        seen[cur] = 1; stroke.push(cur);
        var best = -1, bestScore = 1e9, bx = 0, by = 0;
        for (var ring = 1; ring <= 3 && best < 0; ring++) {
          for (var oy = -ring; oy <= ring; oy++) {
            for (var ox = -ring; ox <= ring; ox++) {
              if (Math.max(Math.abs(ox), Math.abs(oy)) !== ring) continue;
              var j = grid.get((IY[cur] + oy) * cols + IX[cur] + ox);
              if (j === undefined || seen[j]) continue;
              var len = Math.sqrt(ox * ox + oy * oy);
              var score = len - (ox * dx + oy * dy) / len * 0.9;   // near, and not turning back
              if (score < bestScore) { bestScore = score; best = j; bx = ox / len; by = oy / len; }
            }
          }
        }
        if (best >= 0) { dx = bx; dy = by; }
        cur = best;
      }
      byRank = { raster: raster, snake: snake, stroke: stroke };
      built = true;
    }

    function restartScan() { tScan = performance.now(); }

    function draw(now) {
      raf = 0;
      if (!built) return;
      var order = byRank[mode];
      var intro = reduceMotion ? 1e9 : now - tIntro;
      var dur = mode === 'stroke' ? 7600 : 5600, hold = 2600;
      var p;
      if (reduceMotion) p = N;
      else {
        var el = now - tScan - 900;
        if (el > dur + hold) { restartScan(); el = -900; }
        p = Math.max(0, Math.min(1, el / dur)) * N;
      }
      if (!reduceMotion) {
        if (!hasPointer) { tgtY = Math.sin(now / 4200) * 0.075; tgtX = Math.cos(now / 5600) * 0.03; }
        rotY += (tgtY - rotY) * 0.06; rotX += (tgtX - rotX) * 0.06;
      }
      var cy = Math.cos(rotY), sy = Math.sin(rotY), cx = Math.cos(rotX), sx = Math.sin(rotX);
      var f = 1400, ox = W / 2, oy = H / 2;
      for (var i = 0; i < N; i++) {
        var e = Math.max(0, Math.min(1, (intro - DELAY[i]) / 1500)); e = 1 - Math.pow(1 - e, 3);
        var x = SX[i] + (X[i] - SX[i]) * e, y = SY[i] + (Y[i] - SY[i]) * e, z = SZ[i] + (Z[i] - SZ[i]) * e;
        var x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
        var y1 = y * cx - z1 * sx, z2 = y * sx + z1 * cx;
        var s = f / (f + z2);
        PX[i] = ox + x1 * s; PY[i] = oy + y1 * s; PS[i] = s;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      var head = (reduceMotion || p >= N) ? 0 : Math.max(24, Math.round(N * 0.012)), lit = Math.max(0, Math.floor(p) - head), k, q, sz;
      ctx.fillStyle = DIM;
      for (k = Math.floor(p); k < N; k++) { q = order[k]; sz = 1.7 * PS[q]; ctx.fillRect(PX[q] - sz / 2, PY[q] - sz / 2, sz, sz); }
      var bucket = -1;
      for (k = 0; k < lit; k++) {
        var b = Math.floor(k / N * 47.999);
        if (b !== bucket) { bucket = b; ctx.fillStyle = RAMP[b]; }
        q = order[k]; sz = 2.1 * PS[q]; ctx.fillRect(PX[q] - sz / 2, PY[q] - sz / 2, sz, sz);
      }
      ctx.fillStyle = '#ffffff';
      for (k = lit; k < Math.floor(p); k++) { q = order[k]; sz = 3.2 * PS[q]; ctx.fillRect(PX[q] - sz / 2, PY[q] - sz / 2, sz, sz); }
      if (!reduceMotion && visible) raf = requestAnimationFrame(draw);
    }
    function kick() { if (!raf && built) raf = requestAnimationFrame(draw); }

    function start() {
      build();
      tIntro = performance.now(); restartScan();
      kick();
    }

    var fontsReady = (document.fonts && document.fonts.load)
      ? Promise.all([document.fonts.load('800 80px "Unbounded"', 'Sheng-Wei Chan'), document.fonts.load('700 80px "Noto Sans TC"', '詹盛惟')])
      : Promise.resolve();
    var started = false;
    function startOnce() { if (!started) { started = true; start(); } }
    fontsReady.then(startOnce, startOnce);
    setTimeout(startOnce, 2200);   // do not wait forever for web fonts
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { if (started) { build(); kick(); } });
    }

    var resizeTimer;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        // Mobile address bars change the height constantly; only re-sample for real changes.
        if (canvas.clientWidth !== lastW || Math.abs(canvas.clientHeight - lastH) > 140) { build(); kick(); }
      }, 180);
    });
    canvas.addEventListener('pointermove', function (ev) {
      if (ev.pointerType !== 'mouse' || reduceMotion) return;
      hasPointer = true;
      var r = canvas.getBoundingClientRect();
      tgtY = ((ev.clientX - r.left) / r.width - 0.5) * 0.36;
      tgtX = -((ev.clientY - r.top) / r.height - 0.5) * 0.2;
    });
    canvas.addEventListener('pointerleave', function () { hasPointer = false; });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) { visible = entries[0].isIntersecting; if (visible) kick(); }).observe(canvas);
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) kick(); });

    var orderButtons = Array.prototype.slice.call(document.querySelectorAll('[data-order]'));
    orderButtons.forEach(function (b) {
      b.addEventListener('click', function () {
        mode = b.dataset.order; setPressed(orderButtons, b);
        tScan = performance.now() - 900;   // start reading again straight away
        kick();
      });
    });
  })();

  // ---------------------------------------------------- demo 1: reading order
  (function orderDemo() {
    var canvas = document.getElementById('demo-order'), out = document.getElementById('order-readout');
    if (!canvas) return;
    var cols, rows, seq = {}, structure, isStruct, mode = 'raster', prog = 1, raf = 0, t0 = 0, stats = {};

    function setup() {
      var narrow = canvas.clientWidth < 520;
      cols = narrow ? 20 : 30; rows = narrow ? 12 : 16;
      var amp = rows * 0.26, n = cols * rows, x, y;
      var yc = [];
      for (x = 0; x < cols; x++) yc.push(Math.round(rows / 2 - 0.5 + amp * Math.sin(x / (cols - 1) * Math.PI * 1.8 + 0.5)));
      structure = []; isStruct = new Uint8Array(n);
      for (x = 0; x < cols; x++) { structure.push(yc[x] * cols + x); isStruct[yc[x] * cols + x] = 1; }
      // Row by row.
      var raster = new Int32Array(n);
      for (var i = 0; i < n; i++) raster[i] = i;
      // Follow the structure: sweep curves parallel to it, nearest first, alternating direction.
      var cells = [];
      for (y = 0; y < rows; y++) for (x = 0; x < cols; x++) cells.push({ id: y * cols + x, x: x, d: y - yc[x] });
      function band(d) { return d === 0 ? 0 : (d > 0 ? d * 2 - 1 : -d * 2); }
      cells.sort(function (a, b) {
        var ba = band(a.d), bb = band(b.d);
        if (ba !== bb) return ba - bb;
        return (ba % 2 === 0) ? a.x - b.x : b.x - a.x;
      });
      var guided = new Int32Array(n);
      cells.forEach(function (c, k) { guided[c.id] = k; });
      seq = { raster: raster, guided: guided };
      ['raster', 'guided'].forEach(function (m) {
        var sum = 0;
        for (var k = 1; k < structure.length; k++) sum += Math.abs(seq[m][structure[k]] - seq[m][structure[k - 1]]);
        stats[m] = sum / (structure.length - 1);
      });
    }

    function readout() {
      var r = stats.raster.toFixed(1), g = stats.guided.toFixed(1);
      out.innerHTML = mode === 'raster'
        ? t('Row by row: two neighbouring cells of the structure end up <b>' + r + '</b> steps apart in the sequence, on average.',
            '逐列掃描：結構上相鄰的兩格，在序列裡平均相隔 <b>' + r + '</b> 步。')
        : t('Following the structure: <b>' + g + '</b> step apart, on average. Row by row it was <span class="was">' + r + '</span>.',
            '沿著結構：平均只相隔 <b>' + g + '</b> 步。逐列掃描時是 <span class="was">' + r + '</span>。');
    }

    function draw() {
      var c = fit(canvas), ctx = c.ctx, w = c.w, h = c.h, n = cols * rows;
      var pad = 16, stripH = 46, narrowCanvas = w < 520, labelH = narrowCanvas ? 44 : 26;
      var cell = Math.floor(Math.min((w - pad * 2) / cols, (h - pad * 2 - stripH - labelH) / rows));
      var gx = Math.round((w - cell * cols) / 2), gy = pad + Math.max(0, Math.round((h - pad * 2 - stripH - labelH - rows * cell) / 2)), s = seq[mode], limit = prog * n, x, y, id;
      for (y = 0; y < rows; y++) {
        for (x = 0; x < cols; x++) {
          id = y * cols + x;
          var read = s[id] < limit;
          ctx.fillStyle = read ? ramp(s[id] / (n - 1), isStruct[id] ? 1 : 0.55) : 'rgba(147,160,207,0.08)';
          ctx.fillRect(gx + x * cell + 1, gy + y * cell + 1, cell - 2, cell - 2);
          if (isStruct[id]) {
            ctx.strokeStyle = read ? PAPER : 'rgba(238,242,255,0.55)'; ctx.lineWidth = read ? 2 : 1;
            ctx.strokeRect(gx + x * cell + 1.5, gy + y * cell + 1.5, cell - 3, cell - 3);
          }
        }
      }
      // The same cells laid out in the order they were read.
      var sy = gy + rows * cell + labelH, sw = cell * cols, unit = sw / n;
      ctx.font = '12px ' + LABEL_FONT; ctx.fillStyle = '#cdd5f5'; ctx.textBaseline = 'alphabetic';
      if (narrowCanvas) {
        ctx.fillText(t('The same cells, in reading order.', '同一批格子，照被讀到的順序排開。'), gx, sy - 27);
        ctx.fillText(t('White marks the structure.', '白色是那條結構。'), gx, sy - 9);
      } else {
        ctx.fillText(t('The same cells, in the order they were read. White marks the structure.', '同一批格子，照被讀到的順序排開。白色是那條結構。'), gx, sy - 9);
      }
      for (id = 0; id < n; id++) {
        if (s[id] >= limit) continue;
        ctx.fillStyle = ramp(s[id] / (n - 1), 0.5);
        ctx.fillRect(gx + s[id] * unit, sy + 10, Math.max(1, unit + 0.5), stripH - 26);
      }
      ctx.fillStyle = PAPER;
      structure.forEach(function (sid) {
        if (s[sid] < limit) ctx.fillRect(gx + s[sid] * unit, sy + 2, Math.max(1.6, unit), stripH - 10);
      });
      ctx.strokeStyle = LINE; ctx.lineWidth = 1; ctx.strokeRect(gx + 0.5, sy + 10.5, sw - 1, stripH - 27);
    }

    function tick(now) {
      prog = Math.min(1, (now - t0) / 2400);
      draw();
      raf = prog < 1 ? requestAnimationFrame(tick) : 0;
    }
    var buttons = Array.prototype.slice.call(document.querySelectorAll('[data-scan]'));
    buttons.forEach(function (b) {
      b.addEventListener('click', function () {
        mode = b.dataset.scan; setPressed(buttons, b); readout();
        cancelAnimationFrame(raf);
        if (reduceMotion) { prog = 1; draw(); } else { t0 = performance.now(); raf = requestAnimationFrame(tick); }
      });
    });
    function refresh() { setup(); readout(); draw(); }
    onResize(canvas, function () { if (!raf) refresh(); });
    langListeners.push(function () { readout(); draw(); });
    refresh();
  })();

  // ---------------------------------------------------------- demo 2: memory
  (function memoryDemo() {
    var canvas = document.getElementById('demo-memory'), out = document.getElementById('memory-readout');
    var mix = document.getElementById('mix'), gate = document.getElementById('gate');
    if (!canvas) return;
    var n = 240, x = new Float32Array(n), thin = [], BG = 0.12;
    (function signal() {
      for (var i = 0; i < n; i++) x[i] = BG + 0.025 * Math.sin(i * 0.37) + 0.015 * Math.sin(i * 1.3);
      [[26, 2], [58, 2], [64, 2], [103, 3], [148, 2], [154, 2], [160, 2]].forEach(function (s) {
        for (var k = 0; k < s[1]; k++) { x[s[0] + k] = 1; thin.push(s[0] + k); }
      });
      for (var j = 188; j < 222; j++) x[j] = 0.86;     // one wide region, which survives on its own
    })();

    function compute() {
      var a = Number(mix.value) / 100, h = new Float32Array(n), y = new Float32Array(n), i;
      h[0] = x[0];
      for (i = 1; i < n; i++) h[i] = a * h[i - 1] + (1 - a) * x[i];
      for (i = 0; i < n; i++) {
        var r = x[i] - h[i];                                   // what the propagation removed
        var g = gate.checked ? 1 / (1 + Math.exp(-14 * (Math.abs(r) - 0.25))) : 0;
        y[i] = h[i] + g * r;
      }
      var kept = 0;
      thin.forEach(function (k) { kept += Math.max(0, y[k] - BG) / (x[k] - BG); });
      return { h: h, y: y, kept: kept / thin.length };
    }

    function trace(ctx, data, x0, y0, w, h, color, fill) {
      ctx.beginPath();
      for (var i = 0; i < n; i++) {
        var px = x0 + i / (n - 1) * w, py = y0 + h - Math.min(1, data[i]) * h;
        if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
      ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.stroke();
      if (fill) { ctx.lineTo(x0 + w, y0 + h); ctx.lineTo(x0, y0 + h); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
    }

    function draw() {
      var res = compute(), c = fit(canvas), ctx = c.ctx, w = c.w, h = c.h;
      var pad = 18, labelH = 22, rowH = (h - pad * 2 - labelH * 3) / 3, x0 = pad, pw = w - pad * 2, i;
      var rows = [
        { label: t('What goes in: thin strokes on a background', '輸入：背景上的細筆畫'), data: x, color: PAPER },
        { label: t('The state after propagation (pink is what was removed)', '傳遞之後的狀態（粉紅色是被拿掉的部分）'), data: res.h, color: '#5b7cff' },
        { label: gate.checked ? t('What comes out, with the gate', '輸出：打開 Gate') : t('What comes out, without the gate', '輸出：沒有 Gate'), data: res.y, color: gate.checked ? '#ffe45c' : '#5b7cff' }
      ];
      ctx.font = '12px ' + LABEL_FONT; ctx.textBaseline = 'alphabetic';
      rows.forEach(function (row, k) {
        var y0 = pad + k * (rowH + labelH) + labelH;
        ctx.fillStyle = '#cdd5f5'; ctx.fillText(row.label, x0, y0 - 8);
        ctx.strokeStyle = LINE; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x0, y0 + rowH + 0.5); ctx.lineTo(x0 + pw, y0 + rowH + 0.5); ctx.stroke();
        if (k === 1) {
          ctx.fillStyle = 'rgba(255,107,143,0.5)';
          for (i = 0; i < n; i++) {
            var lost = x[i] - res.h[i];
            if (lost > 0.02) {
              var px = x0 + i / (n - 1) * pw, top = y0 + rowH - Math.min(1, x[i]) * rowH;
              ctx.fillRect(px - pw / n / 2, top, pw / n + 0.6, lost * rowH);
            }
          }
        }
        trace(ctx, row.data, x0, y0, pw, rowH, row.color, k === 2 && gate.checked ? 'rgba(255,228,92,0.12)' : null);
      });
      var pct = Math.round(res.kept * 100);
      out.innerHTML = gate.checked
        ? t('With the gate, the thin strokes keep <b>' + pct + '%</b> of their contrast.', '打開 Gate 之後，細筆畫保留了 <b>' + pct + '%</b> 的對比。')
        : t('Without the gate, the thin strokes keep only <span class="was">' + pct + '%</span> of their contrast.', '沒有 Gate 時，細筆畫只剩 <span class="was">' + pct + '%</span> 的對比。');
    }
    mix.addEventListener('input', draw); gate.addEventListener('change', draw);
    onResize(canvas, draw); langListeners.push(draw); draw();
  })();

  // ----------------------------------------------------------- demo 3: trust
  (function trustDemo() {
    var canvas = document.getElementById('demo-trust'), out = document.getElementById('trust-readout');
    var rIn = document.getElementById('noise-r'), pIn = document.getElementById('noise-p');
    if (!canvas) return;
    var muP = -1.1, muM = 1.25, LO = -4, HI = 4, dragging = false;

    function gauss(v, mu, variance) { return Math.exp(-(v - mu) * (v - mu) / (2 * variance)); }
    function draw() {
      var P = Number(pIn.value) / 100, R = Number(rIn.value) / 100;
      var K = P / (P + R), mu = muP + K * (muM - muP), V = (1 - K) * P;
      var c = fit(canvas), ctx = c.ctx, w = c.w, h = c.h;
      var pad = 18, barH = 30, legendH = w < 480 ? 50 : 28, pw = w - pad * 2;
      var plotTop = pad + legendH, base = h - pad - barH - 26, plotH = base - plotTop;
      function sx(v) { return pad + (v - LO) / (HI - LO) * pw; }
      var tallest = Math.max(1 / Math.sqrt(P), 1 / Math.sqrt(R), 1 / Math.sqrt(V));
      function peakOf(variance) { return (1 / Math.sqrt(variance)) / tallest * plotH * 0.94; }
      function curve(m, variance, stroke, fill, dashed) {
        var peak = peakOf(variance);
        ctx.beginPath();
        for (var i = 0; i <= 200; i++) {
          var v = LO + (HI - LO) * i / 200, py = base - gauss(v, m, variance) * peak;
          if (i) ctx.lineTo(sx(v), py); else ctx.moveTo(sx(v), py);
        }
        ctx.setLineDash(dashed ? [5, 5] : []);
        ctx.strokeStyle = stroke; ctx.lineWidth = 2.2; ctx.stroke(); ctx.setLineDash([]);
        ctx.lineTo(sx(HI), base); ctx.lineTo(sx(LO), base); ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
      }
      // Legend, wrapped onto a second line when the canvas is narrow.
      ctx.font = '12px ' + LABEL_FONT; ctx.textBaseline = 'middle';
      var lx = pad, ly = pad + 8;
      [['#5b7cff', t('what it believed before', '原本的判斷'), true],
       ['#2fe3c5', t('new evidence (drag it)', '新證據（可以拖）'), true],
       ['#ffe45c', t('after fusing', '融合後'), false]].forEach(function (item) {
        var tw = ctx.measureText(item[1]).width + 34;
        if (lx + tw > w - pad && lx > pad) { lx = pad; ly += 22; }
        ctx.setLineDash(item[2] ? [4, 4] : []); ctx.strokeStyle = item[0]; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + 22, ly); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#cdd5f5'; ctx.fillText(item[1], lx + 28, ly + 1);
        lx += tw + 14;
      });
      ctx.textBaseline = 'alphabetic';
      ctx.strokeStyle = LINE; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(pad, base + 0.5); ctx.lineTo(w - pad, base + 0.5); ctx.stroke();
      curve(muP, P, '#5b7cff', 'rgba(91,124,255,0.14)', true);
      curve(muM, R, '#2fe3c5', 'rgba(47,227,197,0.12)', true);
      curve(mu, V, '#ffe45c', 'rgba(255,228,92,0.2)', false);
      // Handle on the evidence curve.
      var hx = sx(muM), hy = base - peakOf(R);
      ctx.beginPath(); ctx.arc(hx, hy, 6.5, 0, Math.PI * 2); ctx.fillStyle = '#060b22'; ctx.fill();
      ctx.lineWidth = 2.2; ctx.strokeStyle = '#2fe3c5'; ctx.stroke();
      // Whose word counts for how much.
      var by = base + 26;
      ctx.fillStyle = '#5b7cff'; ctx.fillRect(pad, by, pw * (1 - K), barH - 8);
      ctx.fillStyle = '#2fe3c5'; ctx.fillRect(pad + pw * (1 - K), by, pw * K, barH - 8);
      ctx.fillStyle = '#060b22'; ctx.font = '600 12px ' + LABEL_FONT; ctx.textBaseline = 'middle';
      if ((1 - K) > 0.2) ctx.fillText(t('prior ', '原本 ') + Math.round((1 - K) * 100) + '%', pad + 8, by + (barH - 8) / 2 + 1);
      if (K > 0.2) { ctx.textAlign = 'right'; ctx.fillText(t('evidence ', '新證據 ') + Math.round(K * 100) + '%', w - pad - 8, by + (barH - 8) / 2 + 1); ctx.textAlign = 'left'; }
      ctx.textBaseline = 'alphabetic';
      out.innerHTML = t(
        'Kalman gain <b>' + K.toFixed(2) + '</b>: the new evidence gets ' + Math.round(K * 100) + '% of the say. Uncertainty drops from ' + P.toFixed(2) + ' to <b>' + V.toFixed(2) + '</b>.',
        '卡爾曼增益 <b>' + K.toFixed(2) + '</b>：新證據佔 ' + Math.round(K * 100) + '% 的話語權。不確定度從 ' + P.toFixed(2) + ' 降到 <b>' + V.toFixed(2) + '</b>。');
    }
    function moveTo(ev) {
      var r = canvas.getBoundingClientRect(), pad = 18;
      var v = LO + (ev.clientX - r.left - pad) / (r.width - pad * 2) * (HI - LO);
      muM = Math.max(-3.2, Math.min(3.2, v)); draw();
    }
    canvas.addEventListener('pointerdown', function (ev) {
      if (ev.pointerType === 'touch') return;      // touch scrolls the page; the sliders still work
      dragging = true; canvas.setPointerCapture(ev.pointerId); moveTo(ev);
    });
    canvas.addEventListener('pointermove', function (ev) { if (dragging) moveTo(ev); });
    canvas.addEventListener('pointerup', function () { dragging = false; });
    canvas.addEventListener('pointercancel', function () { dragging = false; });
    rIn.addEventListener('input', draw); pIn.addEventListener('input', draw);
    onResize(canvas, draw); langListeners.push(draw); draw();
  })();

  // ---------------------------------------------------------------- terminal
  (function terminal() {
    var out = document.getElementById('term-out'), form = document.getElementById('term-form'), input = document.getElementById('term-in');
    if (!out || !form) return;
    var EMAIL = 'henrychan940719@gmail.com';
    var PAGES = {
      'dgm-net': ['DGM-Net', 'Image and Vision Computing, revision under review', 'Image and Vision Computing，修訂稿審查中'],
      'deepmine-mamba': ['DeepMine-Mamba', 'Pattern Recognition Letters, revision under review', 'Pattern Recognition Letters，修訂稿審查中'],
      'for-net': ['FoR-Net', 'ISPACS 2026, accepted', 'ISPACS 2026，已接受'],
      'g-mamba': ['G-Mamba', 'IET ICETA 2026, accepted', 'IET ICETA 2026，已接受'],
      'mambapsa': ['MambaPSA', 'IET ICETA 2026, accepted', 'IET ICETA 2026，已接受'],
      'swin-tk': ['Swin-TransKalman', 'capstone project', '專題'],
      'edge-yolo': ['YOLO-CFR / YOLO-LDS', 'edge deployment project', '邊緣部署專題']
    };
    var history = [], hIndex = 0;

    function line(text, cls) { var p = document.createElement('p'); if (cls) p.className = cls; p.textContent = text; out.appendChild(p); return p; }
    function linkLine(before, label, href) {
      var p = document.createElement('p'); p.appendChild(document.createTextNode(before));
      var a = document.createElement('a'); a.href = href; a.textContent = label; p.appendChild(a); out.appendChild(p);
    }
    function gap() { var d = document.createElement('div'); d.className = 'gap'; out.appendChild(d); }
    function say(en, zh) { (isZh() ? zh : en).split('\n').forEach(function (s) { line(s); }); }

    var commands = {
      help: function () {
        say('help             this list\nwhoami           who this is\npapers           papers and projects\nopen <name>      open one of them, e.g. open dgm-net\nnumbers          the figures\ncv               the CV (PDF)\nnotes            admissions notes for juniors (Chinese)\ncontact          how to reach me\nlang en|zh       switch language\nformal           back to the formal site\nclear            clear the screen',
            'help             這份清單\nwhoami           這是誰\npapers           論文與專題\nopen <名稱>      打開其中一篇，例如 open dgm-net\nnumbers          數字\ncv               履歷（PDF）\nnotes            給學弟妹的推甄心得\ncontact          聯絡方式\nlang en|zh       切換語言\nformal           回正式版\nclear            清空畫面');
      },
      whoami: function () {
        say('Sheng-Wei Chan (詹盛惟)\nFourth-year undergraduate at Tamkang University, Advanced Mixed Operating System Lab.\nIncoming M.S. student at NYCU, Data Intelligence Lab, from September 2027.\nWorks on semantic segmentation, document image binarization, medical image segmentation and edge detection.',
            '詹盛惟（Sheng-Wei Chan）\n淡江大學電機工程學系四年級，前瞻性混合作業型系統實驗室。\n2027 年 9 月起就讀陽明交大數據科學與工程研究所，資料智慧實驗室。\n研究語意分割、文件影像二值化、醫學影像分割與邊緣物件偵測。');
      },
      papers: function () {
        Object.keys(PAGES).forEach(function (k) {
          var p = PAGES[k]; line((k + '                ').slice(0, 17) + p[0] + ' — ' + (isZh() ? p[2] : p[1]));
        });
        say('Type open <name> to read one.', '輸入 open <名稱> 打開其中一篇。');
      },
      open: function (arg) {
        var key = (arg || '').toLowerCase();
        if (!PAGES[key]) { line(t('Nothing called "' + (arg || '') + '". Type papers to see the names.', '找不到「' + (arg || '') + '」。輸入 papers 看有哪些名稱。'), 'warn'); return; }
        say('Opening ' + PAGES[key][0] + '…', '正在打開 ' + PAGES[key][0] + '…');
        setTimeout(function () { location.href = '/' + key + '.html'; }, 450);
      },
      numbers: function () {
        say('80.8   % mIoU on Cityscapes — DGM-Net, 53M parameters\n5      papers in 2026 — 3 accepted, 2 journal revisions under review\n17.6   % faster CPU inference — MambaPSA inside YOLO26\n3rd    in the department — GPA 4.27 / 4.3',
            '80.8   % mIoU，Cityscapes — DGM-Net，5300 萬參數\n5      篇論文，2026 年 — 3 篇接受，2 篇期刊修訂審查中\n17.6   % CPU 推論加速 — MambaPSA 放進 YOLO26\n第 3   系排 — GPA 4.27 / 4.3');
      },
      cv: function () { linkLine(t('CV, two pages: ', '履歷，兩頁：'), 'Sheng-Wei-Chan-Academic-CV.pdf', '/reports/Sheng-Wei-Chan-Academic-CV.pdf'); },
      notes: function () { linkLine(t('Admissions notes for juniors (in Chinese): ', '給學弟妹的推甄心得：'), 'admissions.html', '/admissions.html'); },
      contact: function () { linkLine(t('Write to ', '來信：'), EMAIL, 'mailto:' + EMAIL); },
      lang: function (arg) {
        if (arg !== 'en' && arg !== 'zh') { line(t('Use lang en or lang zh.', '用法：lang en 或 lang zh。'), 'warn'); return; }
        setLanguage(arg, true); say('Language set to English.', '語言已切換為中文。');
      },
      formal: function () { say('Going back to the formal site…', '回正式版…'); setTimeout(function () { location.href = '/'; }, 450); },
      ls: function () { line('papers/  projects/  cv.pdf  notes.html'); },
      clear: function () { out.textContent = ''; },
      sudo: function (arg) {
        if ((arg || '').toLowerCase().replace(/\s+/g, ' ') === 'hire henry') {
          line('[sudo] password for visitor: ********');
          say('Access granted. Good call.', '權限通過。眼光不錯。');
          linkLine(t('Next step: write to ', '下一步：寫信到 '), EMAIL, 'mailto:' + EMAIL);
        } else {
          line(t('visitor is not in the sudoers file. The only sudo command that works here is: sudo hire henry', 'visitor 不在 sudoers 名單裡。這裡唯一有效的 sudo 指令是：sudo hire henry'), 'warn');
        }
      }
    };
    commands.exit = commands.formal;

    function run(raw) {
      var text = raw.trim();
      if (!text) return;
      line(text, 'echo');
      history.push(text); hIndex = history.length;
      var parts = text.split(/\s+/), name = parts[0].toLowerCase(), arg = parts.slice(1).join(' ');
      if (Object.prototype.hasOwnProperty.call(commands, name)) commands[name](arg);
      else line(t('Unknown command: ' + name + '. Type help to see what works.', '沒有這個指令：' + name + '。輸入 help 看有哪些可用。'), 'warn');
      if (name !== 'clear') gap();
      out.scrollTop = out.scrollHeight;
    }

    form.addEventListener('submit', function (ev) { ev.preventDefault(); run(input.value); input.value = ''; });
    input.addEventListener('keydown', function (ev) {
      if (ev.key === 'ArrowUp' && history.length) { ev.preventDefault(); hIndex = Math.max(0, hIndex - 1); input.value = history[hIndex]; }
      else if (ev.key === 'ArrowDown' && history.length) { ev.preventDefault(); hIndex = Math.min(history.length, hIndex + 1); input.value = history[hIndex] || ''; }
    });
    document.querySelector('.term-window').addEventListener('click', function (ev) {
      if (ev.target.tagName !== 'A' && !String(window.getSelection())) input.focus({ preventScroll: true });
    });
    document.querySelectorAll('#chips [data-cmd]').forEach(function (b) {
      b.addEventListener('click', function () { run(b.dataset.cmd); });
    });
    say('This terminal knows everything on this site.\nType help, or tap a command below.', '這台終端機知道這個網站上的所有東西。\n輸入 help，或點下面的指令。');
    gap();
  })();

  setLanguage(root.dataset.lang, false);
})();
