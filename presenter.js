/* Presenter mode: only for the owner. For everyone else this file does nothing.
   The notes are encrypted (notes.enc.js); the key is never on the site.
   Turn on in one browser: open the site once with #p=<key> (the key is then kept in that browser).
   Turn off: #p=off.
   Keys while on: Enter = next step, Shift+Enter = previous step, Shift+N = show the original page text instead.
   A "Questions" tab sits in the top menu: point at it and the interview questions open in the middle. Shift+Q hides the tab.
   The step text replaces the intro paragraph of its section (your copy only).
   Shift+P opens the notes in a separate small window. While it is open the page keeps its own text.
   Phone: if v3/presenter_phone.py runs on this computer, the text also goes to the phone.
   Enter always continues from the section that is on the screen. */
(function () {
  var KP = "qmc_pk", KI = "qmc_step", KH = "qmc_hide";
  var qs = new URLSearchParams(location.search);
  if (qs.get("view") === "1") return;  // the shown copy (mirror.js) never shows notes
  var cand = null, fromUrl = false;
  try {
    localStorage.removeItem("qmc_presenter");  // old, open switch: no longer used
    var h = location.hash.match(/[#&]p=([^&]+)/);
    if (h) {
      history.replaceState(null, "", location.pathname + location.search);  // the key does not stay in the address bar
      var v = decodeURIComponent(h[1]);
      if (v === "off") { [KP, KI, KH, "qmc_qa_hide"].forEach(function (k) { localStorage.removeItem(k); }); return; }
      cand = v; fromUrl = true;
    } else cand = localStorage.getItem(KP);
  } catch (e) { return; }
  if (!cand || !window.crypto || !crypto.subtle) return;

  var idx = -1, S = [];
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function put(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  var PH = "http://127.0.0.1:8700", phone = false;
  function send() {
    if (!phone) return;
    var s = S[idx], nx = S[idx + 1];
    var body = JSON.stringify({ idx: idx, n: S.length, t: s ? s.t : "", say: s ? s.say : "Press Enter on the computer to start.", next: nx ? nx.t + ": " + nx.say.replace(/<[^>]+>/g, "").slice(0, 90) + "..." : "" });
    // text/plain keeps it a simple request (no preflight)
    fetch(PH + "/step", { method: "POST", headers: { "Content-Type": "text/plain" }, body: body }).catch(function () { phone = false; });
  }
  function ping() {
    fetch(PH + "/ping", { cache: "no-store" }).then(function (r) {
      var was = phone; phone = r.ok; if (phone && !was) send();
    }).catch(function () { phone = false; });
  }
  // separate notes window (same site, so this page writes into it directly)
  var win = null;
  var WIN_HTML = '<!doctype html><html><head><meta charset="utf-8"><title>Notes</title><style>' +
    'html,body{margin:0;background:#0b0d12;color:#d6dae4;font:19px/1.5 system-ui,sans-serif}' +
    '.w{padding:14px 16px 30px}.t{font-size:12px;color:#7a8296;margin-bottom:8px}' +
    '.nx{margin-top:20px;font-size:13px;color:#5d6476;border-top:1px solid #1d2230;padding-top:8px}b{color:#fff}' +
    '</style></head><body><div class="w"><div class="t" id="t"></div><div id="say"></div><div class="nx" id="nx"></div></div></body></html>';
  function winOpen() { return !!(win && !win.closed); }
  function openWin() {
    var w = window.open("", "qmc_notes", "width=560,height=420");
    if (!w) return;
    win = w;
    // always rewrite: drops key handlers left by an earlier load of the site
    w.document.open(); w.document.write(WIN_HTML); w.document.close();
    w.document.addEventListener("keydown", onKey, true);
    show();
  }
  function toWin() {
    if (!winOpen()) return;
    var s = S[idx], nx = S[idx + 1], d = win.document;
    try {
      d.getElementById("t").textContent = s ? (idx + 1) + "/" + S.length + " · " + s.t : "0/" + S.length;
      d.getElementById("say").innerHTML = s ? s.say : "Press Enter to start.";
      d.getElementById("nx").textContent = nx ? "Next: " + nx.say.replace(/<[^>]+>/g, "").slice(0, 110) + "..." : "";
    } catch (e) {}
  }
  // the step text takes the place of the section's own intro paragraph (your copy only)
  var swapped = null;
  function restore() {
    if (!swapped) return;
    swapped.innerHTML = swapped.getAttribute("data-orig"); swapped.removeAttribute("data-orig"); swapped = null;
  }
  function inPage() {
    restore();
    var s = S[idx];
    if (!s || get(KH) === "1" || winOpen()) return;
    var el = document.querySelector("#" + s.sec + " p.lead");
    if (!el) return;
    el.setAttribute("data-orig", el.innerHTML);
    el.innerHTML = s.say;
    swapped = el;
  }
  function show() { send(); toWin(); inPage(); }
  // the section that fills the upper part of the screen right now
  function onScreen() {
    var y = Math.min(window.innerHeight * 0.35, 260), secs = document.querySelectorAll("section");
    for (var i = 0; i < secs.length; i++) { var r = secs[i].getBoundingClientRect(); if (r.top <= y && r.bottom > y) return secs[i].id || ""; }
    // above the first section: the title screen
    if (secs.length && secs[0].getBoundingClientRect().top > y) return "top";
    return "";
  }
  function firstOf(sec) { for (var i = 0; i < S.length; i++) if (S[i].sec === sec) return i; return -1; }
  function goTo(i, run) {
    if (!S.length) return;
    idx = Math.max(0, Math.min(S.length - 1, i));
    lastGo = Date.now();
    put(KI, String(idx));
    show();
    if (run === false || !S[idx].act) return;
    try { var r = S[idx].act(); if (r && r.catch) r.catch(function () {}); } catch (e) {}
  }
  var lastGo = 0;
  function next() {
    var sec = onScreen(), cur = S[idx];
    // you scrolled somewhere else by hand: start that section from its first step
    // (ignored for 2 s after a step, while the page may still be scrolling there)
    if (sec && Date.now() - lastGo > 2000 && (!cur || cur.sec !== sec)) {
      var f = firstOf(sec);
      if (f >= 0) return goTo(f);
    }
    goTo(idx + 1);
  }
  var KQ = "qmc_qa_hide";
  // a big "Questions" tab in the top menu; point at it and all questions open in the middle of the screen
  function sidePanel() {
    var Q = window.QMC_QA;
    if (!Q || !Q.length) return;
    var st = document.createElement("style");
    st.textContent =
      "#qmcQTab{margin-left:22px;padding:7px 16px;border:1px solid #3a4054;border-radius:8px;background:#1a1e2a;" +
      "color:#e2e5ec;font:600 14px/1 system-ui,sans-serif;cursor:default;white-space:nowrap}" +
      "#qmcQTab:hover{background:#242a3a}" +
      "#qmcQBox{display:none;position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:90;" +
      "width:min(820px,92vw);max-height:84vh;overflow:auto;background:rgba(11,13,18,0.98);border:1px solid #2f3548;" +
      "border-radius:12px;padding:20px 24px;box-shadow:0 20px 60px rgba(0,0,0,0.6);" +
      "font:15px/1.55 system-ui,sans-serif;color:#aab1c2}" +
      "#qmcQBox.on{display:block}" +
      "#qmcQBox p{margin:0 0 16px}#qmcQBox p:last-child{margin:0}#qmcQBox b{display:block;color:#fff;font-size:16px;margin-bottom:4px}" +
      "body.qa-hide #qmcQTab,body.qa-hide #qmcQBox{display:none}";
    document.head.appendChild(st);
    var tab = document.createElement("div");
    tab.id = "qmcQTab";
    tab.textContent = "Questions";
    var nav = document.querySelector("nav.nav");
    (nav || document.body).appendChild(tab);  // appended last, so the menu's other items keep their places
    var box = document.createElement("div");
    box.id = "qmcQBox";
    box.innerHTML = Q.map(function (x) { return "<p><b>" + x.q + "</b>" + x.a + "</p>"; }).join("");
    document.body.appendChild(box);
    var t = 0;
    function open() { clearTimeout(t); box.classList.add("on"); }
    function close() { clearTimeout(t); t = setTimeout(function () { box.classList.remove("on"); }, 250); }
    tab.addEventListener("mouseenter", open); tab.addEventListener("mouseleave", close);
    box.addEventListener("mouseenter", open); box.addEventListener("mouseleave", close);
    document.body.classList.toggle("qa-hide", get(KQ) === "1");
  }
  function start() {
    S = window.QMC_SCRIPT || [];
    sidePanel();
    var saved = parseInt(get(KI), 10);
    if (!isNaN(saved) && saved >= 0 && saved < S.length) idx = saved;
    // only show where you stopped; nothing moves until you press Enter
    show();
    ping(); setInterval(ping, 3000);
    // notes window closed by hand: put the text back into the page
    var had = false;
    setInterval(function () { var o = winOpen(); if (o !== had) { had = o; inPage(); } }, 700);
  }
  function onKey(e) {
    var tag = (e.target && e.target.tagName) || "";
    if (tag === "TEXTAREA" || (tag === "INPUT" && e.target.type === "text")) return;
    if (e.key === "Enter" || e.code === "Enter" || e.code === "NumpadEnter") {
      e.preventDefault(); e.stopPropagation();
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      if (e.shiftKey) goTo(idx - 1); else next();
    } else if (e.shiftKey && e.code === "KeyN") {
      e.preventDefault();
      put(KH, get(KH) === "1" ? null : "1"); inPage();
    } else if (e.shiftKey && e.code === "KeyQ") {
      e.preventDefault();
      put(KQ, get(KQ) === "1" ? null : "1");
      document.body.classList.toggle("qa-hide", get(KQ) === "1");
    } else if (e.shiftKey && e.code === "KeyP") {
      e.preventDefault();
      if (winOpen()) { win.close(); win = null; inPage(); } else openWin();
    }
  }
  function b64(x) { return Uint8Array.from(atob(x), function (c) { return c.charCodeAt(0); }); }
  function unlock() {
    var E = window.QMC_ENC;
    if (!E) return;
    var enc = new TextEncoder();
    crypto.subtle.importKey("raw", enc.encode(cand), "PBKDF2", false, ["deriveKey"]).then(function (base) {
      return crypto.subtle.deriveKey({ name: "PBKDF2", salt: b64(E.s), iterations: E.n, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    }).then(function (key) {
      return crypto.subtle.decrypt({ name: "AES-GCM", iv: b64(E.i) }, key, b64(E.c));
    }).then(function (pt) {
      put(KP, cand);
      var url = URL.createObjectURL(new Blob([new TextDecoder().decode(pt)], { type: "text/javascript" }));
      var sc = document.createElement("script");
      sc.src = url;
      sc.onload = function () { URL.revokeObjectURL(url); on(); };
      document.head.appendChild(sc);
    }).catch(function () {
      // wrong key: stay a normal site; forget a stored key that no longer fits
      if (!fromUrl) put(KP, null);
    });
  }
  // keys and the page title only after the key proved right
  function on() {
    document.title = "MY COPY (notes) | " + document.title;
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("pagehide", function () {
      if (winOpen()) try { win.document.getElementById("say").textContent = "The site was reloaded. Press Shift+P on the site to connect again."; } catch (e) {}
    });
    start();
  }
  var s = document.createElement("script");
  s.src = "notes.enc.js?v=" + Date.now();
  s.onload = unlock;
  document.head.appendChild(s);
})();
