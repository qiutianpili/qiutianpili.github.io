/* Live2D desk pet (l2d-widget 0.1.2, MIT, self-hosted; user 2026-12-08).
   Desktop only: never loads on phones/tablets (≤760px wide or touch-first) or very short windows.
   Loads after the page is idle; "休眠" is remembered across pages until the rest tab is clicked. */
(function () {
  "use strict";
  if (window.__l2dLoaded) return;
  window.__l2dLoaded = true;
  var mq = window.matchMedia ? function (q) { return window.matchMedia(q).matches; } : function () { return false; };
  if (/^\/(ns|sri)(\/|$)/.test(location.pathname)) return;
  if (document.documentElement.hasAttribute("data-no-l2d")) return;
  if (mq("(max-width: 760px)") || mq("(pointer: coarse)") || mq("(max-height: 520px)")) return;

  // needs WebGL; old or GPU-less browsers simply go without the desk pet
  try {
    var glc = document.createElement("canvas"), gl = glc.getContext("webgl2") || glc.getContext("webgl");
    if (!gl) return;
    var lose = gl.getExtension("WEBGL_lose_context"); if (lose) lose.loseContext();
  } catch (e) { return; }

  var BASE = "/assets/l2d/";
  var KEY = "l2d-sleep";
  function get() { try { return localStorage.getItem(KEY) === "1"; } catch (e) { return false; } }
  function set(v) { try { v ? localStorage.setItem(KEY, "1") : localStorage.removeItem(KEY); } catch (e) {} }

  function watchWake() {
    // the library's rest tab says 正在休息; clicking it wakes the model
    var tries = 0, t = setInterval(function () {
      var spans = document.querySelectorAll("span");
      for (var i = 0; i < spans.length; i++) {
        if (spans[i].textContent === "正在休息" && spans[i].parentNode) {
          clearInterval(t);
          spans[i].parentNode.addEventListener("click", function () { set(false); }, { once: true });
          return;
        }
      }
      if (++tries > 40) clearInterval(t);
    }, 250);
  }

  function start() {
    var s = document.createElement("script");
    s.src = BASE + "l2d-widget.min.js?v=2612082330";
    s.async = true;
    s.onload = create;
    function create() {
      if (!window.L2D_WIDGET) return;
      var w = window.L2D_WIDGET.createWidget({
        model: {
          path: BASE + "models/reimu/reimu.model3.json",
          scale: 1,
          tips: {
            welcomeMessage: ["欢迎来到秋天霹雳的小站～", "博丽神社欢迎你～"],
            messages: ["累了就休息一下吧", "记得喝水哦", "点右侧的菜单可以找到全部文章和项目", "看到喜欢的工具可以收藏起来～"],
            duration: 4000,
            interval: 9000
          }
        },
        position: "bottom-left",
        size: 240,
        primaryColor: "rgba(29,29,31,0.82)",
        transitionType: "fade",
        transitionDuration: 600,
        menus: {
          items: [
            { icon: "mdi:bed", label: "休眠", onClick: function (wg) { set(true); wg.sleep(); watchWake(); } },
            { icon: "mdi:information-outline", label: "关于", onClick: function () { window.open("https://github.com/hacxy/l2d-widget", "_blank", "noopener"); } }
          ]
        }
      });
      if (get() && w && w.sleep) {
        setTimeout(function () { w.sleep(); watchWake(); }, 50);
      }
    }
    document.head.appendChild(s);
  }

  function idle() {
    if ("requestIdleCallback" in window) requestIdleCallback(start, { timeout: 3000 });
    else setTimeout(start, 1200);
  }
  if (document.readyState === "complete") idle();
  else window.addEventListener("load", idle, { once: true });
})();
