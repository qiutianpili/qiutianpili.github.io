/* Rainbow fluid layer for the homepage hero card (20610728.xyz).
   A canvas inside .hero, under its scrim, at 25% opacity: soft rainbow colour fields drift,
   swirl and slowly shift hue, and one extra field follows the pointer over the card. Rendered tiny and blurred, so it is cheap.
   Follows the site theme (data-theme / system); still frame under prefers-reduced-motion;
   pauses on hidden tabs. */
(function () {
  "use strict";
  var doc = document, root = doc.documentElement;
  if (doc.getElementById("rainbow-fluid")) return;
  var mqDark = matchMedia("(prefers-color-scheme: dark)");
  var mqCalm = matchMedia("(prefers-reduced-motion: reduce)");
  var SCALE = 10; // CSS px per canvas px

  var cv = doc.createElement("canvas");
  cv.id = "rainbow-fluid";
  cv.setAttribute("aria-hidden", "true");
  var st = doc.createElement("style");
  st.id = "rainbow-fluid-css";
  st.textContent =
    "#rainbow-fluid{position:absolute;top:-12%;left:-12%;inset:-12%;width:124%;height:124%;z-index:-2;pointer-events:none;" +
    "opacity:.25;filter:blur(22px) saturate(1.15);transform:translateZ(0)}";
  doc.head.appendChild(st);

  var ctx = cv.getContext("2d");
  var host = null;
  var W = 0, H = 0, t = Math.random() * 100, last = 0, running = false;
  var px = 0.5, py = 0.4, tx = 0.5, ty = 0.4, pAmp = 0, pTarget = 0;

  // each field: hue offset, orbit centre, orbit radii, speeds, phase, size
  var F = [
    [0,   .22, .25, .20, .16, .050, .043, 0.0, .62],
    [55,  .70, .20, .22, .18, .037, .061, 1.7, .55],
    [120, .85, .70, .16, .20, .058, .032, 3.1, .60],
    [190, .45, .62, .26, .14, .029, .052, 4.4, .66],
    [250, .15, .80, .18, .22, .046, .038, 5.2, .58],
    [300, .55, .30, .24, .20, .033, .057, 2.4, .52],
    [340, .35, .95, .20, .12, .041, .027, 0.9, .50]
  ];

  function dark() {
    var th = root.getAttribute("data-theme");
    return th === "dark" || (th !== "light" && mqDark.matches);
  }
  function resize() {
    var r = host.getBoundingClientRect();
    W = Math.max(24, Math.ceil(r.width * 1.24 / SCALE));
    H = Math.max(24, Math.ceil(r.height * 1.24 / SCALE));
    cv.width = W; cv.height = H;
    draw();
  }
  function blob(x, y, r, h, d, a) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    var c = d ? "hsla(" + h + ",75%,34%," : "hsla(" + h + ",92%,70%,";
    g.addColorStop(0, c + a + ")");
    g.addColorStop(0.55, c + (a * 0.45) + ")");
    g.addColorStop(1, c + "0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  function draw() {
    if (!W) return;
    var d = dark(), m = Math.max(W, H), shift = t * 9;
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = "source-over";
    for (var i = 0; i < F.length; i++) {
      var f = F[i];
      // two coupled orbits give a slow swirling, fluid-like drift
      var a1 = t * f[5] * 6.283 + f[7], a2 = t * f[6] * 6.283 - f[7];
      var x = (f[1] + Math.cos(a1) * f[3] + Math.sin(a2 * 0.7) * 0.06) * W;
      var y = (f[2] + Math.sin(a2) * f[4] + Math.cos(a1 * 0.6) * 0.05) * H;
      var r = m * f[8] * (0.9 + 0.12 * Math.sin(a1 + a2));
      blob(x, y, r, (f[0] + shift) % 360, d, d ? 0.5 : 0.62);
    }
    if (pAmp > 0.01) blob(px * W, py * H, m * 0.28, (shift * 2 + 200) % 360, d, (d ? 0.6 : 0.7) * pAmp);
  }
  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    if (now - last < 33) return; // ~30 fps is plenty for a blurred field
    var dt = Math.min(0.1, (now - (last || now)) / 1000);
    last = now;
    t += dt;
    px += (tx - px) * 0.08; py += (ty - py) * 0.08;
    pAmp += (pTarget - pAmp) * 0.05;
    draw();
  }
  function start() {
    if (running || mqCalm.matches || doc.hidden) { draw(); return; }
    running = true; last = 0; requestAnimationFrame(frame);
  }
  function stop() { running = false; }

  function bind() {
    host.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return;
      var r = host.getBoundingClientRect();
      tx = (e.clientX - r.left + r.width * 0.12) / (r.width * 1.24);
      ty = (e.clientY - r.top + r.height * 0.12) / (r.height * 1.24);
      pTarget = 1;
    }, { passive: true });
    host.addEventListener("pointerleave", function () { pTarget = 0; });
    if (window.ResizeObserver) new ResizeObserver(resize).observe(host); else addEventListener("resize", resize);
  }
  doc.addEventListener("visibilitychange", function () { doc.hidden ? stop() : start(); });
  var re = function () { draw(); };
  (mqDark.addEventListener ? mqDark.addEventListener("change", re) : mqDark.addListener(re));
  addEventListener("hark-theme", re);
  new MutationObserver(re).observe(root, { attributes: true, attributeFilter: ["data-theme"] });
  (mqCalm.addEventListener ? mqCalm.addEventListener("change", function () { stop(); start(); }) : 0);

  function mount() {
    host = doc.querySelector(".hero");
    if (!host) return;
    host.insertBefore(cv, host.firstChild);
    bind(); resize(); start();
  }
  if (doc.body) mount(); else doc.addEventListener("DOMContentLoaded", mount);
})();
