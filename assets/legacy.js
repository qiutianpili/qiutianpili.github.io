/* Old-browser support for 20610728.xyz (Chrome/Edge 70+, Firefox 68+), 2026-12-08.
   Loaded first in <head> on every page. Each piece checks for the feature and does
   nothing on modern browsers. Plain ES5 on purpose. */
(function (w, d) {
  'use strict';
  var OP = Object.prototype, def = function (o, k, v) {
    if (o && !(k in o)) try { Object.defineProperty(o, k, { value: v, writable: true, configurable: true }); } catch (e) { o[k] = v; }
  };
  if (typeof globalThis === 'undefined') w.globalThis = w;
  def(Object, 'fromEntries', function (it) { var o = {}; Array.from(it, function (p) { o[p[0]] = p[1]; }); return o; });
  def(Object, 'hasOwn', function (o, k) { return OP.hasOwnProperty.call(o, k); });
  def(Promise, 'allSettled', function (ps) {
    return Promise.all(Array.from(ps, function (p) {
      return Promise.resolve(p).then(function (v) { return { status: 'fulfilled', value: v }; },
        function (r) { return { status: 'rejected', reason: r }; });
    }));
  });
  def(String.prototype, 'replaceAll', function (s, r) {
    if (s instanceof RegExp) return this.replace(s, r);
    return this.split(String(s)).join(typeof r === 'function' ? r(String(s)) : r);
  });
  def(Array.prototype, 'at', function (i) { i = Math.trunc(i) || 0; if (i < 0) i += this.length; return this[i]; });
  def(String.prototype, 'at', function (i) { i = Math.trunc(i) || 0; if (i < 0) i += this.length; return this.charAt(i) || undefined; });
  def(Array.prototype, 'flat', function (n) { n = n === undefined ? 1 : n; return n < 1 ? this.slice() : this.reduce(function (a, v) { return a.concat(Array.isArray(v) ? v.flat(n - 1) : v); }, []); });
  def(Array.prototype, 'flatMap', function (f, t) { return this.map(f, t).flat(); });
  if (!w.queueMicrotask) w.queueMicrotask = function (f) { Promise.resolve().then(f); };
  if (!w.structuredClone) w.structuredClone = function (v) { return v === undefined ? v : JSON.parse(JSON.stringify(v)); };
  if (!w.requestIdleCallback) w.requestIdleCallback = function (f) { return setTimeout(function () { f({ didTimeout: false, timeRemaining: function () { return 8; } }); }, 1); };
  if (!w.cancelIdleCallback) w.cancelIdleCallback = clearTimeout;
  var EP = w.Element && Element.prototype;
  if (EP) {
    def(EP, 'replaceChildren', function () { while (this.firstChild) this.removeChild(this.firstChild); for (var i = 0; i < arguments.length; i++) this.append(arguments[i]); });
    def(EP, 'toggleAttribute', function (n, f) { if (f === undefined) f = !this.hasAttribute(n); if (f) this.setAttribute(n, ''); else this.removeAttribute(n); return f; });
  }
  // Blob.text() / arrayBuffer() arrived in Chrome 76 / Firefox 69
  if (w.Blob) {
    var rd = function (b, how) { return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = function () { no(r.error); }; r[how](b); }); };
    def(Blob.prototype, 'text', function () { return rd(this, 'readAsText'); });
    def(Blob.prototype, 'arrayBuffer', function () { return rd(this, 'readAsArrayBuffer'); });
  }
  // canvas roundRect (Chrome 99): plain rounded path
  var C2 = w.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype;
  if (C2) def(C2, 'roundRect', function (x, y, W, H, r) {
    r = Math.min(Math.abs(+(Array.isArray(r) ? r[0] : r) || 0), Math.abs(W) / 2, Math.abs(H) / 2);
    this.moveTo(x + r, y); this.arcTo(x + W, y, x + W, y + H, r); this.arcTo(x + W, y + H, x, y + H, r);
    this.arcTo(x, y + H, x, y, r); this.arcTo(x, y, x + W, y, r); this.closePath();
  });
  // matchMedia: addEventListener('change') <-> addListener
  if (w.matchMedia) try {
    var mq = w.matchMedia('all');
    if (!mq.addEventListener && mq.addListener) {
      var MP = Object.getPrototypeOf(mq);
      MP.addEventListener = function (t, f) { if (t === 'change') this.addListener(f); };
      MP.removeEventListener = function (t, f) { if (t === 'change') this.removeListener(f); };
    }
  } catch (e) {}
  // ResizeObserver (Firefox 69): window resize + periodic size check
  if (!w.ResizeObserver) w.ResizeObserver = function (cb) {
    var els = [], last = [], self = this, t = 0;
    function check() {
      var ch = [];
      els.forEach(function (el, i) { var r = el.getBoundingClientRect(); if (!last[i] || last[i].width !== r.width || last[i].height !== r.height) { last[i] = r; ch.push({ target: el, contentRect: r }); } });
      if (ch.length) cb(ch, self);
    }
    function sched() { if (!t) t = setTimeout(function () { t = 0; check(); }, 100); }
    w.addEventListener('resize', sched);
    var iv = setInterval(check, 500);
    this.observe = function (el) { if (els.indexOf(el) < 0) { els.push(el); sched(); } };
    this.unobserve = function (el) { var i = els.indexOf(el); if (i >= 0) { els.splice(i, 1); last.splice(i, 1); } };
    this.disconnect = function () { els = []; last = []; clearInterval(iv); w.removeEventListener('resize', sched); };
  };

  // ---- CSS help on old engines ----
  var root = d.documentElement, CS = w.CSS && CSS.supports ? function (s) { try { return CSS.supports(s); } catch (e) { return false; } } : function () { return false; };
  var legacy = !CS('color: light-dark(#000, #fff)');
  if (!legacy) return;
  root.className += ' lg-legacy';
  function ready(f) { if (d.readyState !== 'loading') f(); else d.addEventListener('DOMContentLoaded', f); }

  // flex gap (Chrome 84): detect, then emulate with margins on flex children
  function flexGapOk() {
    var f = d.createElement('div'); f.style.cssText = 'display:flex;flex-direction:column;row-gap:1px;position:absolute;visibility:hidden';
    f.appendChild(d.createElement('div')); f.appendChild(d.createElement('div'));
    (d.body || root).appendChild(f); var ok = f.scrollHeight === 1; f.parentNode.removeChild(f); return ok;
  }
  // :has() (Chrome 105 / Firefox 121): the few patterns the site's CSS relies on,
  // mirrored as classes (see the matching gated rules in the stylesheets)
  function hasClasses() {
    var q = function (s) { return [].slice.call(d.querySelectorAll(s)); };
    if (d.getElementById('siteSearch')) d.body.classList.add('lg-search');
    q('.cards').forEach(function (e) { e.classList.toggle('lg-has4', e.children.length === 4); });
    q('.step').forEach(function (e) { e.classList.toggle('lg-haspanel', [].some.call(e.children, function (c) { return c.classList.contains('step__panel'); })); });
    q('.timeline > li > p').forEach(function (e) { e.classList.toggle('lg-chiponly', e.children.length === 1 && e.children[0].classList.contains('chip') && !e.textContent.replace(e.children[0].textContent, '').trim()); });
    q('.checklist').forEach(function (e) { e.classList.toggle('lg-hasnote', !!e.querySelector('.checklist__note')); });
    q('.pair').forEach(function (e) { var l = e.lastElementChild; e.classList.toggle('lg-pairside', !!l && (l.classList.contains('callout') || l.classList.contains('aside'))); });
  }
  var px = function (v) { return parseFloat(v) || 0; };
  function gapFix() {
    var all = d.body.getElementsByTagName('*');
    for (var i = 0; i < all.length; i++) {
      var el = all[i], cs = w.getComputedStyle(el);
      if (cs.display !== 'flex' && cs.display !== 'inline-flex') continue;
      var rg = px(cs.rowGap), cg = px(cs.columnGap); if (!rg && !cg) continue;
      var col = cs.flexDirection.indexOf('column') === 0, wrap = cs.flexWrap !== 'nowrap', rev = /reverse/.test(cs.flexDirection);
      var kids = [].filter.call(el.children, function (c) { var s = w.getComputedStyle(c); return s.display !== 'none' && s.position !== 'absolute' && s.position !== 'fixed'; });
      kids.forEach(function (c, j) {
        if (c.__lgGap) return; c.__lgGap = 1;
        if (wrap) { if (col) { c.style.marginBottom = rg + 'px'; c.style.marginRight = cg + 'px'; } else { c.style.marginRight = cg + 'px'; c.style.marginBottom = rg + 'px'; } return; }
        if (!j) return;
        if (col) c.style[rev ? 'marginBottom' : 'marginTop'] = rg + 'px';
        else c.style[rev ? 'marginRight' : 'marginLeft'] = cg + 'px';
      });
      if (wrap && !el.__lgWrap) { el.__lgWrap = 1; el.style.marginBottom = (px(cs.marginBottom) - rg) + 'px'; el.style.marginRight = (px(cs.marginRight) - cg) + 'px'; }
    }
  }
  ready(function () {
    hasClasses();
    if (!flexGapOk()) {
      root.className += ' lg-noflexgap'; gapFix();
      var t = 0; if (w.MutationObserver) new MutationObserver(function () { if (!t) t = setTimeout(function () { t = 0; gapFix(); hasClasses(); }, 120); }).observe(d.body, { childList: true, subtree: true });
    } else if (w.MutationObserver) {
      var u = 0; new MutationObserver(function () { if (!u) u = setTimeout(function () { u = 0; hasClasses(); }, 120); }).observe(d.body, { childList: true, subtree: true });
    }
  });
})(window, document);
