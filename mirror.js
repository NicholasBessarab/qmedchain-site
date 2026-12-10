/* Mirror: a second copy of the site repeats everything done in the first one.
   Works only in the browser that holds the presenter key; for anyone else this file does nothing.
   Messages go through BroadcastChannel: only between tabs of this one browser, never over the network.
   Your copy:    the site in presenter mode. It sends.
   Shown copy:   the same site opened with ?view=1 in another tab or window. It repeats,
                 keeps the normal page text and shows no notes. Share this one.
   Sent: scrolling, clicks, sliders, drags, pointer moves and the presenter's own calls.
   Shift+R in your copy reloads both copies, to start again from the same clean state.
   Both copies use the same random numbers, so simulated measurements match. */
(function () {
  // only in the owner's browser (the one that holds the presenter key); everyone else gets the plain site
  var OWNER = false;
  try { OWNER = !!localStorage.getItem("qmc_pk") || /[#&]p=(?!off)/.test(location.hash); } catch (e) {}
  if (!OWNER) return;
  var q = new URLSearchParams(location.search);
  var VIEW = q.get("view") === "1";
  var SEND = !VIEW;
  if ((!VIEW && !SEND) || !window.BroadcastChannel) return;

  // the same random numbers in both copies (seeded generator, same seed on every load)
  var seed = 20240611;
  Math.random = function () {
    seed = (seed + 0x6d2b79f5) | 0;
    var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  var bc = new BroadcastChannel("qmc_mirror");

  function path(el) {
    var p = [];
    while (el && el.nodeType === 1) {
      if (el === document.documentElement) { p.unshift("html"); break; }
      if (el.id) { p.unshift("#" + CSS.escape(el.id)); break; }
      var i = 1, s = el;
      while ((s = s.previousElementSibling)) i++;
      p.unshift(":nth-child(" + i + ")");
      el = el.parentElement;
    }
    return p.join(" > ");
  }
  function find(p) { try { return document.querySelector(p); } catch (e) { return null; } }

  // where the page is: the section at the top of the screen and how far into it
  function anchor() {
    var secs = document.querySelectorAll("section");
    for (var i = 0; i < secs.length; i++) {
      var r = secs[i].getBoundingClientRect();
      if (r.bottom > 0) return { id: secs[i].id, f: r.height ? -r.top / r.height : 0 };
    }
    return null;
  }

  if (SEND) {
    var EV = ["pointerdown", "pointermove", "pointerup", "pointerleave", "pointercancel", "click", "input", "change"];
    EV.forEach(function (t) {
      document.addEventListener(t, function (e) {
        var el = e.target;
        if (!el || el.nodeType !== 1) return;
        var m = { k: "ev", t: t, p: path(el) };
        if (t === "input" || t === "change") { m.v = el.value; if (el.type === "checkbox" || el.type === "radio") m.c = el.checked; }
        else {
          var r = el.getBoundingClientRect();
          m.x = r.width ? (e.clientX - r.left) / r.width : 0.5;
          m.y = r.height ? (e.clientY - r.top) / r.height : 0.5;
          m.b = e.button; m.bs = e.buttons; m.sh = e.shiftKey;
        }
        bc.postMessage(m);
      }, true);
    });
    var pend = false;
    function sendScroll() {
      if (pend) return; pend = true;
      requestAnimationFrame(function () { pend = false; bc.postMessage({ k: "sc", a: anchor(), y: window.scrollY }); });
    }
    window.addEventListener("scroll", sendScroll, { passive: true });
    // scrolling inside a box (wide circuits, the machine on a narrow screen)
    document.addEventListener("scroll", function (e) {
      var el = e.target;
      if (el && el.nodeType === 1) bc.postMessage({ k: "es", p: path(el), l: el.scrollLeft, t: el.scrollTop });
    }, true);
    // the presenter calls some parts of the page directly; repeat those calls too
    function wrap(name) {
      var o = window[name];
      if (!o) return;
      Object.keys(o).forEach(function (f) {
        var fn = o[f];
        if (typeof fn !== "function" || fn.__m) return;
        var w = function () { bc.postMessage({ k: "api", o: name, f: f, a: [].slice.call(arguments) }); return fn.apply(this, arguments); };
        w.__m = 1; o[f] = w;
      });
    }
    window.addEventListener("load", function () { wrap("QMC_UI"); wrap("QMC_LABUI"); });
    document.addEventListener("keydown", function (e) {
      if (e.shiftKey && e.code === "KeyR") { e.preventDefault(); bc.postMessage({ k: "reload" }); setTimeout(function () { location.reload(); }, 150); }
    }, true);
    bc.onmessage = function (e) { if (e.data && e.data.k === "hello") sendScroll(); };
  }

  if (VIEW) {
    // events made by this script have no real pointer behind them
    ["setPointerCapture", "releasePointerCapture"].forEach(function (n) {
      var f = Element.prototype[n];
      if (f) Element.prototype[n] = function () { try { return f.apply(this, arguments); } catch (e) {} };
    });
    function fire(m) {
      var el = find(m.p);
      if (!el) return;
      if (m.t === "input" || m.t === "change") {
        if (m.v != null && "value" in el) el.value = m.v;
        if (m.c != null) el.checked = m.c;
        el.dispatchEvent(new Event(m.t, { bubbles: true }));
        return;
      }
      var r = el.getBoundingClientRect();
      var o = { bubbles: m.t !== "pointerleave", cancelable: true, view: window,
        clientX: r.left + m.x * r.width, clientY: r.top + m.y * r.height,
        button: m.b || 0, buttons: m.bs || 0, shiftKey: !!m.sh };
      var ev;
      if (m.t === "click") ev = new MouseEvent("click", o);
      else { o.pointerId = 1; o.pointerType = "mouse"; o.isPrimary = true; ev = new PointerEvent(m.t, o); }
      el.dispatchEvent(ev);
    }
    bc.onmessage = function (e) {
      var m = e.data;
      if (!m) return;
      try {
        if (m.k === "ev") fire(m);
        else if (m.k === "sc") {
          var y = m.y, s = m.a && document.getElementById(m.a.id);
          if (s) y = s.getBoundingClientRect().top + window.scrollY + m.a.f * s.offsetHeight;
          window.scrollTo({ top: y, behavior: "instant" });
        } else if (m.k === "es") {
          var el = find(m.p);
          if (el) { el.scrollLeft = m.l; el.scrollTop = m.t; }
        } else if (m.k === "api") {
          var o = window[m.o];
          if (o && typeof o[m.f] === "function") o[m.f].apply(o, m.a || []);
        } else if (m.k === "reload") location.reload();
      } catch (err) {}
    };
    window.addEventListener("load", function () { bc.postMessage({ k: "hello" }); });
  }
})();
