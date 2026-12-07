/* Liquid glass card tilt for 20610728.xyz (2026-12-07).
   Hovering a card presses it down toward the pointer: it tilts (rotateX/Y), shrinks slightly,
   and a soft light follows the pointer. Pressing pushes it further. Delegated, so cards a page
   renders later (calculator lists etc.) work too. Skips touch-only devices and reduced motion.
   Styles live in liquid-glass.css (.lg-tilt / .lg-press). */
(function () {
  "use strict";
  if (window.__glassTilt) return;
  window.__glassTilt = true;
  var mm = window.matchMedia;
  if (!mm || !mm("(hover: hover) and (pointer: fine)").matches || mm("(prefers-reduced-motion: reduce)").matches) return;
  var SEL = [
    ".x-am", "#posts .cards > .x-post", ".x-work", ".x-tile", ".hero > .callout",
    ".cards > div", ".step__panel", ".doc .card-row > div", ".doc .link-grid a.tile",
    ".post-card", ".tool-card", ".resource-card", ".friend-card", ".empty-state", ".profile-panel",
    ".cx-card", ".feature-card", ".mode-card", ".sv-card", ".x-card"
  ].join(",");
  var MAX = 7; // degrees
  var cur = null, raf = 0, last = null;

  function apply() {
    raf = 0;
    if (!cur || !last) return;
    var r = cur.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var x = Math.min(1, Math.max(0, (last.clientX - r.left) / r.width));
    var y = Math.min(1, Math.max(0, (last.clientY - r.top) / r.height));
    // big cards tilt less so they don't swing
    var k = Math.min(1, 420 / Math.max(r.width, r.height * 1.6)) * MAX;
    var s = cur.style;
    s.setProperty("--mx", (x * 100).toFixed(1) + "%");
    s.setProperty("--my", (y * 100).toFixed(1) + "%");
    s.setProperty("--ry", ((x - 0.5) * 2 * k).toFixed(2) + "deg");
    s.setProperty("--rx", ((0.5 - y) * 2 * k).toFixed(2) + "deg");
  }
  function leave(el) {
    el.classList.remove("lg-tilt", "lg-press");
    el.style.removeProperty("--rx");
    el.style.removeProperty("--ry");
  }
  document.addEventListener("pointermove", function (e) {
    if (e.pointerType && e.pointerType !== "mouse" && e.pointerType !== "pen") return;
    var el = e.target && e.target.closest ? e.target.closest(SEL) : null;
    if (el && el.closest(".x-reveal:not(.is-in)")) el = null; // still animating in
    if (el !== cur) {
      if (cur) leave(cur);
      cur = el;
      if (cur) cur.classList.add("lg-tilt");
    }
    last = e;
    if (cur && !raf) raf = requestAnimationFrame(apply);
  }, { passive: true });
  document.addEventListener("pointerdown", function (e) {
    if (cur && cur.contains(e.target)) cur.classList.add("lg-press");
  }, { passive: true });
  document.addEventListener("pointerup", function () { if (cur) cur.classList.remove("lg-press"); }, { passive: true });
  document.addEventListener("pointerleave", function () { if (cur) { leave(cur); cur = null; } });
  window.addEventListener("blur", function () { if (cur) { leave(cur); cur = null; } });
})();
