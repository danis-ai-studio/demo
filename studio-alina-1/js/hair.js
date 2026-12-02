/* Голова с волосами: тысячи прядей рисуются один раз в «карту» (корни→кончики, блик),
   а цвет подставляется заново за миллисекунды: ползунками, при прокрутке или омбре. Без внешних библиотек. */
(function () {
  var LW = 600, LH = 760;                                     // логические размеры
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function smooth(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

  /* ---------- цвет: светлота + оттенок + омбре + тёмные корни ---------- */
  var HUES = [[0, 44, 12], [.17, 28, 44], [.34, 36, 62], [.52, 20, 68], [.68, 6, 70], [.84, -12, 52], [1, 6, 40]];
  function hsl(h, s, l) {
    h = ((h % 360) + 360) % 360; s /= 100; l /= 100; var a = s * Math.min(l, 1 - l);
    function f(n) { var k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }
    return [f(0), f(8), f(4)];
  }
  function warm(w) {
    for (var i = 1; i < HUES.length; i++) if (w <= HUES[i][0]) { var a = HUES[i - 1], b = HUES[i], t = (w - a[0]) / (b[0] - a[0]); return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
    return [HUES[6][1], HUES[6][2]];
  }
  function pal(L, W, O, R) {
    var hs = warm(W), h = hs[0], s = hs[1] * (1 - Math.abs(L - 50) / 110);
    var base = hsl(h, s, L);
    var tip = O > 0 ? hsl(h + O * 3, s * (1 - .15 * O), Math.min(93, L + O * 32)) : base;
    var root = R ? hsl(h - 2, Math.min(100, s * 1.05), Math.max(5, L - 20 - O * 4)) : hsl(h - 1, s, Math.max(4, L - 5));
    return { base: base, tip: tip, root: root, O: O, R: R, L: L, W: W };
  }
  function lut(p) {                                           // 256 цветов вдоль пряди: от корней к кончикам
    var out = new Uint8ClampedArray(256 * 3), mid = .56 - .3 * p.O, rootEnd = p.R ? .16 : .05;
    for (var i = 0; i < 256; i++) {
      var u = i / 255, c;
      if (u < rootEnd) c = p.root;
      else if (u < mid) { var t = smooth(rootEnd, mid, u); c = [0, 1, 2].map(function (k) { return p.root[k] + (p.base[k] - p.root[k]) * t; }); }
      else { var t2 = p.O ? smooth(mid, 1, u) : 0; c = [0, 1, 2].map(function (k) { return p.base[k] + (p.tip[k] - p.base[k]) * t2; }); }
      out[i * 3] = c[0]; out[i * 3 + 1] = c[1]; out[i * 3 + 2] = c[2];
    }
    return out;
  }

  /* ---------- карта волос ---------- */
  function sheen(x, y) {
    return .95 * Math.exp(-(Math.pow((x - 252) / 58, 2) + Math.pow((y - 172) / 30, 2))) +
           .62 * Math.exp(-(Math.pow((x - 203) / 26, 2) + Math.pow((y - 440) / 85, 2))) +
           .5 * Math.exp(-(Math.pow((x - 398) / 22, 2) + Math.pow((y - 480) / 95, 2))) +
           .35 * Math.exp(-(Math.pow((x - 330) / 40, 2) + Math.pow((y - 170) / 20, 2)));
  }
  function domeY(dx) { return 276 - 128 * Math.sqrt(Math.max(0, 1 - Math.pow(dx / 104, 2))); }
  function cr(p, t) {                                         // сплайн Catmull-Rom по точкам
    var n = p.length - 1, f = t * n, i = Math.min(n - 1, Math.floor(f)), u = f - i;
    var p0 = p[Math.max(0, i - 1)], p1 = p[i], p2 = p[i + 1], p3 = p[Math.min(n, i + 2)];
    function c(a, b, d, e) { return .5 * ((2 * b) + (-a + d) * u + (2 * a - 5 * b + 4 * d - e) * u * u + (-a + 3 * b - 3 * d + e) * u * u * u); }
    return [c(p0[0], p1[0], p2[0], p3[0]), c(p0[1], p1[1], p2[1], p3[1])];
  }
  function layer(S, kind, seed) {
    var cv = document.createElement('canvas'); cv.width = LW * S; cv.height = LH * S;
    var g = cv.getContext('2d', { willReadFrequently: true }); g.scale(S, S); g.lineCap = 'round';
    var rnd = rng(seed), front = kind === 'front';
    if (front) {                                              // сплошная «шапка» у корней, чтобы не было просветов
      g.fillStyle = 'rgb(6,128,0)'; g.beginPath(); g.ellipse(300, 276, 104, 128, 0, Math.PI + .12, 2 * Math.PI - .12);
      for (var x = 396; x >= 204; x -= 8) g.lineTo(x, 198 + 78 * Math.pow((x - 300) / 104, 2));
      g.closePath(); g.fill();
      g.fillStyle = 'rgb(75,120,0)';
      [-1, 1].forEach(function (sg) {                          // бока: волосы закрывают уши
        g.beginPath();
        for (var a = -.25; a <= .95; a += .1) g.lineTo(300 + sg * 107 * Math.cos(a), 290 + 126 * Math.sin(a));
        for (var a2 = .95; a2 >= -.25; a2 -= .1) g.lineTo(300 + sg * 90 * Math.cos(a2), 290 + 114 * Math.sin(a2));
        g.closePath(); g.fill();
      });
    } else {
      var gr = g.createLinearGradient(0, 220, 0, 690); gr.addColorStop(0, 'rgb(40,78,0)'); gr.addColorStop(1, 'rgb(225,78,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(196, 270); g.bezierCurveTo(140, 380, 128, 560, 146, 676); g.lineTo(454, 676); g.bezierCurveTo(472, 560, 460, 380, 404, 270); g.closePath(); g.fill();
    }
    var N = front ? 2100 : 2900, locks = [-1, 1].map(function () { var a = []; for (var l = 0; l < 11; l++) a.push({ x: l / 10, y: rnd(), ph: rnd() * 6.28, amp: 7 + rnd() * 15, k: rnd() }); return a; });
    for (var k = 0; k < N; k++) {
      var sg = rnd() < .5 ? -1 : 1, q = rnd(), lk = locks[sg < 0 ? 0 : 1][Math.floor(rnd() * 11)], r1 = lk.x + (rnd() - .5) * .12, r2 = clamp(lk.y + (rnd() - .5) * .1, 0, 1), r3 = lk.k, j0 = rnd();
      var dxm = 48 + (1 - q) * 20 + rnd() * 14, P = [
        [300 + sg * (1 + rnd() * 5), 150 + q * 46],
        [300 + sg * dxm, domeY(dxm) + q * 34 - 4],
        [300 + sg * (104 + rnd() * 5), 268 + q * 22 + rnd() * 8],
        front ? [300 + sg * (112 + rnd() * 24), 392 + rnd() * 30] : [300 + sg * (118 + rnd() * 62), 400 + rnd() * 50],
        null,
        front ? [300 + sg * (96 + 20 + r1 * 72), 565 + r2 * 120] : [300 + sg * (122 + r1 * 92), 604 + r2 * 106]];
      P[4] = [(P[3][0] + P[5][0]) / 2 + sg * (r3 - .45) * 22, (P[3][1] + P[5][1]) / 2];
      var amp = lk.amp * (.8 + rnd() * .4), fr = 1.5 + lk.k * .9, ph = lk.ph + (rnd() - .5) * .5, w0 = (front ? 1.5 : 2.1) + rnd() * 1.1, n = 38, prev = null;
      for (var i = 0; i <= n; i++) {
        var t = i / n, pt = cr(P, t), x = pt[0], y = pt[1];
        x += amp * Math.sin(fr * t * 6.283 + ph) * smooth(.3, 1, t) + (t > .84 ? sg * Math.pow((t - .84) / .16, 2) * 16 : 0);
        if (prev) {
          var depth = front ? 28 * Math.exp(-Math.pow((Math.abs(x - 300) - 100) / 20, 2)) : 55 * Math.exp(-Math.pow((x - 300) / 100, 2)), gv = clamp(50 + j0 * 165 + (rnd() - .5) * 34 - depth, 0, 255), b = clamp(sheen(x, y) * 255, 0, 255);
          g.strokeStyle = 'rgb(' + Math.round(t * 255) + ',' + Math.round(gv) + ',' + Math.round(b) + ')';
          g.lineWidth = w0 * (1 - .45 * t * t); g.beginPath(); g.moveTo(prev[0], prev[1]); g.lineTo(x, y); g.stroke();
        }
        prev = [x, y];
      }
    }
    return { cv: cv, data: g.getImageData(0, 0, cv.width, cv.height) };
  }

  /* ---------- голова, шея, плечи (неподвижно) ---------- */
  function body(S) {
    var cv = document.createElement('canvas'); cv.width = LW * S; cv.height = LH * S; var g = cv.getContext('2d'); g.scale(S, S);
    var gr = g.createLinearGradient(0, 560, 0, 760); gr.addColorStop(0, '#f7eee4'); gr.addColorStop(1, '#e9dccd');
    g.fillStyle = gr; g.beginPath(); g.moveTo(40, 760); g.bezierCurveTo(52, 640, 140, 556, 258, 530); g.lineTo(342, 530); g.bezierCurveTo(460, 556, 548, 640, 560, 760); g.closePath(); g.fill();
    gr = g.createLinearGradient(0, 360, 0, 620); gr.addColorStop(0, '#d6ad99'); gr.addColorStop(.22, '#e8cab8'); gr.addColorStop(1, '#f0d8c8');
    g.fillStyle = gr; g.beginPath(); g.moveTo(262, 360); g.lineTo(338, 360); g.bezierCurveTo(340, 430, 348, 500, 380, 548); g.lineTo(220, 548); g.bezierCurveTo(252, 500, 260, 430, 262, 360); g.closePath(); g.fill();
    g.fillStyle = '#f0d8c8'; g.beginPath(); g.moveTo(228, 538); g.quadraticCurveTo(300, 650, 372, 538); g.quadraticCurveTo(300, 556, 228, 538); g.fill();
    g.fillStyle = '#e4c3af'; [[212, 296], [388, 296]].forEach(function (e) { g.beginPath(); g.ellipse(e[0], e[1], 10, 23, 0, 0, 7); g.fill(); });
    gr = g.createRadialGradient(282, 255, 10, 300, 290, 150); gr.addColorStop(0, '#f8e4d6'); gr.addColorStop(1, '#e6c4b0');
    g.fillStyle = gr; g.beginPath(); g.ellipse(300, 290, 88, 112, 0, 0, 7); g.fill();
    [[236, 332], [364, 332]].forEach(function (c) { var b = g.createRadialGradient(c[0], c[1], 2, c[0], c[1], 48); b.addColorStop(0, 'rgba(226,142,142,.30)'); b.addColorStop(1, 'rgba(226,142,142,0)'); g.fillStyle = b; g.fillRect(c[0] - 50, c[1] - 50, 100, 100); });
    g.lineCap = 'round'; g.strokeStyle = 'rgba(139,104,92,.62)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(248, 268); g.quadraticCurveTo(266, 259, 285, 266); g.moveTo(352, 268); g.quadraticCurveTo(334, 259, 315, 266); g.stroke();
    g.strokeStyle = 'rgba(150,108,96,.8)'; g.lineWidth = 2.4;
    g.beginPath(); g.moveTo(254, 292); g.quadraticCurveTo(268, 302, 283, 292); g.moveTo(346, 292); g.quadraticCurveTo(332, 302, 317, 292); g.stroke();
    g.strokeStyle = 'rgba(170,120,105,.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(300, 300); g.quadraticCurveTo(306, 326, 297, 333); g.stroke();
    g.fillStyle = '#d68d8f'; g.beginPath(); g.moveTo(278, 357); g.quadraticCurveTo(289, 349, 300, 354); g.quadraticCurveTo(311, 349, 322, 357); g.quadraticCurveTo(300, 378, 278, 357); g.fill();
    g.strokeStyle = 'rgba(150,80,84,.5)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(279, 357); g.quadraticCurveTo(300, 362, 321, 357); g.stroke();
    return cv;
  }


  /* ---------- вид со спины: только волосы и плечи, без лица ---------- */
  function layerBackView(S, seed) {
    var cv = document.createElement('canvas'); cv.width = LW * S; cv.height = LH * S;
    var g = cv.getContext('2d', { willReadFrequently: true }); g.scale(S, S); g.lineCap = 'round';
    var rnd = rng(seed);
    function half(y) { return y < 300 ? 112 * Math.sqrt(Math.max(.02, 1 - Math.pow((300 - y) / 152, 2))) : 112 + (y - 300) * .12 + Math.max(0, (y - 520) * .22); }
    // тёмная «масса» под прядями: чтобы не было просветов
    var gr = g.createLinearGradient(0, 150, 0, 700); gr.addColorStop(0, 'rgb(14,70,0)'); gr.addColorStop(1, 'rgb(215,70,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(300, 148);
    for (var y = 150; y <= 650; y += 12) g.lineTo(300 + half(y) - 8, y);
    for (var y2 = 650; y2 >= 150; y2 -= 12) g.lineTo(300 - half(y2) + 8, y2);
    g.closePath(); g.fill();
    var LK = 22, locks = []; for (var l = 0; l < LK; l++) locks.push({ ph: rnd() * 6.28, amp: 5 + rnd() * 19, fr: 1.1 + rnd() * 1.6, len: 640 + rnd() * 70, sh: .7 + rnd() * .6 });
        // подшёрстка: широкие тёмные пряди закрывают просветы и дают глубину
    for (var u = 0; u < 1500; u++) {
      var ux = rnd() * 2 - 1, uax = Math.abs(ux), uP = [[300 + (rnd() - .5) * 20, 154], [300 + ux * 44, 162 + uax * 14], [300 + ux * 84, 204 + uax * 30], [300 + ux * half(300) * .9, 300], [300 + ux * half(450) * .9, 450], [300 + ux * half(560) * .9, 570], [300 + ux * half(600) * .9, 596 + rnd() * 18]];
      var up = null, uw = 5 + rnd() * 5, ug = 40 + rnd() * 55 - 30 * uax;
      for (var q = 0; q <= 26; q++) { var ut = q / 26, upt = cr(uP, ut), ux1 = upt[0] + 6 * Math.sin(ut * 9 + u), uy1 = upt[1];
        if (up) { g.strokeStyle = 'rgb(' + Math.round(ut * 255) + ',' + Math.round(clamp(ug, 20, 120)) + ',0)'; g.lineWidth = uw * (1 - .75 * ut * ut); g.beginPath(); g.moveTo(up[0], up[1]); g.lineTo(ux1, uy1); g.stroke(); }
        up = [ux1, uy1]; }
    }
    var N = 7200;
    for (var k = 0; k < N; k++) {
      var xh = (rnd() * 2 - 1), ax = Math.abs(xh), li = Math.min(LK - 1, Math.floor((xh + 1) / 2 * LK)), lk = locks[li], lf = ((xh + 1) / 2 * LK) % 1;
      var jx = (rnd() - .5) * .035, x = xh + jx;
      var P = [[300 + (rnd() - .5) * 28, 150 + rnd() * 10],
               [300 + x * 46, 156 + ax * 14], [300 + x * 82, 196 + ax * 30], [300 + x * half(300) * .96, 300],
               [300 + x * half(450) * .96, 450], [300 + x * half(560) * .97, 570], [300 + x * half(640) * .98, lk.len + (rnd() - .35) * 78]];
      var w0 = .9 + rnd() * .75, ph = lk.ph + (rnd() - .5) * .35, amp = lk.amp * (.75 + rnd() * .5), j0 = rnd(), n = 44, prev = null, cl = rnd() < .08 ? 1 : 0;
      for (var i = 0; i <= n; i++) {
        var t = i / n, pt = cr(P, t), px = pt[0], py = pt[1];
        px += amp * Math.sin(lk.fr * t * 6.283 + ph) * smooth(.12, .75, t);
        if (t > .86) px += (x < 0 ? -1 : 1) * Math.pow((t - .86) / .14, 2) * 14 * (lk.sh);
        if (prev) {
          var sh1 = .95 * Math.exp(-(Math.pow((px - 232) / 52, 2) + Math.pow((py - 188) / 22, 2)));
          var sh2 = .8 * Math.exp(-Math.pow((px - (268 + 16 * Math.sin(py * .011 + ph * .3))) / 26, 2)) * smooth(210, 330, py) * (1 - smooth(560, 690, py));
          var sh3 = .4 * Math.exp(-Math.pow((px - 420) / 20, 2)) * smooth(250, 340, py);
          var b = clamp((sh1 + sh2 + sh3) * (.72 + .28 * j0) * 255, 0, 255);
          var edge = 34 * Math.pow(ax, 2.2) + 22 * Math.abs(2 * lf - 1) + 18 * smooth(500, 700, py);         // тени между локонами и по краям
          var gv = clamp(60 + j0 * 150 * lk.sh + (rnd() - .5) * 22 - edge, 0, 255);
          g.strokeStyle = 'rgb(' + Math.round(clamp(t * 255, 0, 255)) + ',' + Math.round(gv) + ',' + Math.round(b) + ')';
          g.lineWidth = cl ? w0 * .6 : w0 * (1 - .5 * t * t); g.beginPath(); g.moveTo(prev[0], prev[1]); g.lineTo(px, py); g.stroke();
        }
        prev = [px, py];
      }
    }
    return { cv: cv, data: g.getImageData(0, 0, cv.width, cv.height) };
  }
  function bodyBack(S) {
    var cv = document.createElement('canvas'); cv.width = LW * S; cv.height = LH * S; var g = cv.getContext('2d'); g.scale(S, S);
    var gr = g.createLinearGradient(0, 520, 0, 760); gr.addColorStop(0, '#f7eee4'); gr.addColorStop(1, '#e8dacb');
    g.fillStyle = gr; g.beginPath(); g.moveTo(30, 760); g.bezierCurveTo(44, 640, 130, 566, 250, 540); g.lineTo(350, 540); g.bezierCurveTo(470, 566, 556, 640, 570, 760); g.closePath(); g.fill();
    return cv;
  }

  var built = {};
  function build(S, mode) {
    var key = S + mode;
    if (!built[key]) built[key] = mode === 'bv' ? { seq: ['B', 0], layers: [layerBackView(S, 7)], body: bodyBack(S) } : { seq: [0, 'B', 1], layers: [layer(S, 'back', 11), layer(S, 'front', 29)], body: body(S) };
    return built[key];
  }

  /* ---------- вывод ---------- */
  function Head(canvas, S, mode) {
    var m = build(S, mode || 'face'), w = canvas.width = LW * S, h = canvas.height = LH * S, ctx = canvas.getContext('2d');
    var outs = m.layers.map(function () { var c = document.createElement('canvas'); c.width = w; c.height = h; var cx = c.getContext('2d'); return { c: c, x: cx, id: cx.createImageData(w, h) }; });
    this.render = function (A, B, wipe, shine) {
      var la = lut(A), lb = B ? lut(B) : la, rows = new Float32Array(h), glow = new Float32Array(h), sh = shine == null ? .5 : shine;
      for (var y = 0; y < h; y++) { var ly = y / S; rows[y] = wipe ? 1 - smooth(wipe.y - 26, wipe.y + 26, ly) : 0; glow[y] = wipe ? Math.exp(-Math.pow((ly - wipe.y) / 14, 2)) * .5 : 0; }
      m.layers.forEach(function (lay, li) {
        var s = lay.data.data, o = outs[li].id.data;
        for (var i = 0, p = 0, y = 0; y < h; y++) {
          var mx = rows[y], gl = glow[y];
          for (var x = 0; x < w; x++, i += 4) {
            var a = s[i + 3]; if (!a) { o[i + 3] = 0; continue; }
            var u = s[i] * 3, r, g, b;
            if (mx <= 0) { r = la[u]; g = la[u + 1]; b = la[u + 2]; }
            else if (mx >= 1) { r = lb[u]; g = lb[u + 1]; b = lb[u + 2]; }
            else { r = la[u] + (lb[u] - la[u]) * mx; g = la[u + 1] + (lb[u + 1] - la[u + 1]) * mx; b = la[u + 2] + (lb[u + 2] - la[u + 2]) * mx; }
            var f = .74 + .5 * s[i + 1] / 255, sp = s[i + 2] / 255 * sh * .55 + gl;
            r = r * f; g = g * f; b = b * f;
            o[i] = r + (255 - r) * sp; o[i + 1] = g + (246 - g) * sp; o[i + 2] = b + (232 - b) * sp; o[i + 3] = a;
          }
        }
        outs[li].x.putImageData(outs[li].id, 0, 0);
      });
      ctx.clearRect(0, 0, w, h);
      m.seq.forEach(function (e) { ctx.drawImage(e === 'B' ? m.body : outs[e].c, 0, 0); });
    };
  }
  window.HairHead = { Head: Head, pal: pal, warm: warm, hsl: hsl, build: build, lut: lut };
})();
