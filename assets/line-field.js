/* Interactive line-field background for 20610728.xyz.
   Fine vertical lines drift in a slow wave; moving the pointer pushes and swings them,
   and they spring back. Fixed canvas behind the page, pointer-events none.
   Respects prefers-reduced-motion (static), pauses when the tab is hidden,
   follows the site theme (data-theme / system). Opt out: <html data-no-lines>. */
(function () {
  "use strict";
  if (window.__lineField) return;
  window.__lineField = 1;
  var doc = document, root = doc.documentElement;
  if (root.hasAttribute("data-no-lines")) return;
  var cv = doc.createElement("canvas");
  if (!cv.getContext) return;
  var ctx = cv.getContext("2d");
  cv.setAttribute("aria-hidden", "true");
  cv.className = "line-field";
  cv.style.cssText = "position:fixed;top:0;left:0;inset:0;width:100vw;height:100vh;z-index:-1;pointer-events:none;display:block";

  var mqDark = matchMedia("(prefers-color-scheme: dark)");
  var mqCalm = matchMedia("(prefers-reduced-motion: reduce)");
  var coarse = matchMedia("(pointer: coarse)").matches;

  var W = 0, H = 0, dpr = 1, GAP = 9, STEP = 14, cols = 0, rows = 0;
  var off, vel, tgt, wsum, pxs, wv, wvT = -1, PAD = 9, glow = "", color = "", t = 0, last = 0, running = false, slowFrames = 0;

  function dark() {
    var th = root.getAttribute("data-theme");
    return th === "dark" || (th !== "light" && mqDark.matches);
  }
  var soft = 1; // fainter behind long-form text
  function setColor() {
    var d = dark();
    color = d ? "rgba(178,165,255," + (0.20 * soft) + ")" : "rgba(124,98,206," + (0.30 * soft) + ")";
    glow = d ? "rgba(140,118,235," + (0.16 * soft) + ")" : "rgba(186,164,240," + (0.28 * soft) + ")";
  }
  function fixBackground() {
    // the canvas sits at z-index -1, so the page colour must live on <html>, not <body>
    var b = doc.body; if (!b) return;
    var st = doc.getElementById("line-field-css");
    if (st) st.disabled = true;
    var bg = getComputedStyle(b).backgroundColor;
    if (st) st.disabled = false;
    if (!bg || bg === "rgba(0, 0, 0, 0)" || bg === "transparent") return;
    if (!st) { st = doc.createElement("style"); st.id = "line-field-css"; doc.head.appendChild(st); }
    st.textContent = "html{background:" + bg + "!important}body{background:transparent!important}";
  }
  function resize() {
    var w = innerWidth, h = innerHeight;
    var big = w * h > 2.2e6;
    dpr = Math.min(window.devicePixelRatio || 1, big ? 1.25 : 1.75);
    W = w; H = h;
    GAP = w < 700 ? 7 : 8;
    STEP = coarse ? 14 : big ? 12 : 10;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    var nc = Math.ceil(w / GAP) + 2 * PAD + 1, nr = Math.ceil(h / STEP) + 2;
    var no = new Float32Array(nc * nr), nv = new Float32Array(nc * nr);
    off = no; vel = nv; tgt = new Float32Array(nc * nr); wsum = new Float32Array(nc * nr); pxs = new Float32Array(nc * nr); wv = new Float32Array(nc * nr); wvT = -1; cols = nc; rows = nr;
    if (!running) draw();
  }

  // ambient flow (SnowLuma-like): rippling lines whose phase meanders across x,
  // so neighbouring lines bunch into soft creases that drift slowly
  var sin = Math.sin;
  function wave(x, y, tt) {
    var phi = 4.2 * sin(x * 0.0037 + y * 0.0009 + tt * 0.07) + 2.6 * sin(x * 0.0061 - y * 0.0013 - tt * 0.05) + 1.8 * sin(y * 0.0021 + x * 0.0012 + tt * 0.04);
    var amp = 30 + 16 * sin(x * 0.0019 - y * 0.0015 + tt * 0.03);
    return amp * sin(y * 0.0135 + 0.9 * sin(y * 0.0058 + x * 0.0011 + tt * 0.06) + phi + tt * 0.25) + 14 * sin(y * 0.0062 - x * 0.0024 + tt * 0.11);
  }
  function fillWave() {
    for (var c = 0; c < cols; c++) {
      var x0 = (c - PAD) * GAP, base = c * rows;
      for (var r = 0; r < rows; r++) wv[base + r] = wave(x0, (r - 1) * STEP, t);
    }
  }

  // pointer trail: each recent sample bends nearby lines along its motion and pinches them
  // toward its path; lines follow that target on an underdamped spring, so they swing back.
  var trail = [], acc = null, SIG = 62, LIFE = 1.4;
  function step(dt) {
    if (acc) { trail.push(acc); acc = null; if (trail.length > 28) trail.shift(); }
    var n = trail.length, i, c, r, k, s, tg = tgt;
    var ws = wsum;
    var px = pxs;
    for (i = 0; i < tg.length; i++) { tg[i] = 0; ws[i] = 0; px[i] = 0; }
    var S2 = 2 * SIG * SIG, reach = SIG * 3;
    for (k = 0; k < n; k++) {
      s = trail[k]; s.age += dt;
      var life = 1 - s.age / LIFE; if (life <= 0) continue;
      life *= life;
      var bend = s.vx * 1.2 * life, pinch = 0.4 * life;
      var c0 = Math.max(0, Math.floor((s.x - reach - 70) / GAP) + PAD), c1 = Math.min(cols - 1, Math.ceil((s.x + reach + 70) / GAP) + PAD);
      var r0 = Math.max(0, Math.floor((s.y - reach) / STEP) + 1), r1 = Math.min(rows - 1, Math.ceil((s.y + reach) / STEP) + 1);
      for (c = c0; c <= c1; c++) {
        var xr = (c - PAD) * GAP - s.x, base = c * rows;
        for (r = r0; r <= r1; r++) {
          var dx = xr + wv[base + r], dy = (r - 1) * STEP - s.y, g = Math.exp(-(dx * dx + dy * dy) / S2);
          if (g > 0.01) { tg[base + r] += bend * g; ws[base + r] += pinch * g; px[base + r] += pinch * g * s.x; }
        }
      }
    }
    while (trail.length && trail[0].age > LIFE) trail.shift();
    // bend saturates and the pinch strength is capped, so shaking the pointer over one spot
    // can never fold lines over each other (no "ball"); it just settles into a soft crease
    for (c = 0; c < cols; c++) {
      var xc = (c - PAD) * GAP, bb = c * rows;
      for (r = 0; r < rows; r++) {
        i = bb + r;
        var B = tg[i], P = ws[i], t1 = 34 * Math.tanh(B / 34);
        if (P > 0.0005) { var pc = px[i] / P, pe = P > 0.4 ? 0.4 : P; t1 -= (xc + wv[i] - pc) * pe; }
        var v = (vel[i] + (t1 - off[i]) * 0.06) * 0.82;
        vel[i] = v; off[i] += v;
      }
    }
  }

  function draw() {
    if (!W) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    // soft violet glow at the top centre
    var gr = ctx.createRadialGradient(W / 2, -H * 0.15, 0, W / 2, -H * 0.15, Math.max(W * 0.6, H * 0.9));
    gr.addColorStop(0, glow); gr.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    if (wvT !== t) { fillWave(); wvT = t; }
    ctx.strokeStyle = color;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    for (var c = 0; c < cols; c++) {
      var x0 = (c - PAD) * GAP, base = c * rows;
      for (var r = 0; r < rows; r++) {
        var y = (r - 1) * STEP, x = x0 + wv[base + r] + off[base + r];
        if (r === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
  }

  function frame(now) {
    if (!running) return;
    var dt = last ? now - last : 16; last = now;
    if (dt > 34) slowFrames++; else if (slowFrames > 0) slowFrames--;
    if (slowFrames > 90 && STEP < 24) { STEP += 4; slowFrames = 0; resize(); }
    t += Math.min(dt, 50) / 1000;
    fillWave(); wvT = t; step(Math.min(dt, 50) / 1000); draw();
    requestAnimationFrame(frame);
  }
  function start() {
    if (running || mqCalm.matches || doc.hidden) return;
    running = true; last = 0; requestAnimationFrame(frame);
  }
  function stop() { running = false; }

  var lx = null, ly = 0;
  function move(e) {
    var x = e.clientX, y = e.clientY;
    if (lx !== null) {
      var vx = x - lx; if (vx > 60) vx = 60; else if (vx < -60) vx = -60;
      if (acc) { acc.x = x; acc.y = y; acc.vx += vx; } else acc = { x: x, y: y, vx: vx, age: 0 };
    }
    lx = x; ly = y;
  }

  function init() {
    if (doc.querySelector("main.doc, .doc-head")) soft = 0.6;
    doc.body.insertBefore(cv, doc.body.firstChild);
    fixBackground(); setColor(); resize();
    addEventListener("resize", resize, { passive: true });
    addEventListener("pointermove", move, { passive: true });
    addEventListener("pointerdown", move, { passive: true });
    doc.addEventListener("pointerleave", function () { lx = null; });
    addEventListener("pointerup", function (e) { if (e.pointerType !== "mouse") lx = null; }, { passive: true });
    doc.addEventListener("visibilitychange", function () { doc.hidden ? stop() : start(); });
    var re = function () { setTimeout(function () { setColor(); fixBackground(); if (!running) draw(); }, 0); if (!running) draw(); };
    addEventListener("hark-theme", re);
    if (mqDark.addEventListener) mqDark.addEventListener("change", re);
    new MutationObserver(re).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
    if (mqCalm.addEventListener) mqCalm.addEventListener("change", function () { mqCalm.matches ? (stop(), draw()) : start(); });
    start();
  }
  if (doc.body) init(); else doc.addEventListener("DOMContentLoaded", init);
})();
