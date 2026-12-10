/* QMedChain interactive site. All result numbers come from data.js (exported from the saved V3 results). */
(function () {
  "use strict";
  const D = window.QMC;
  const Q = "#f47230", C = "#4a93ec", H = "#1fc59c", S = "#9b87f5";
  const TEXT2 = "#a3a9b7", TEXT3 = "#6f7686", LINE = "#262b38";
  const $ = (id) => document.getElementById(id);
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function fit(cv) {
    const r = cv.getBoundingClientRect(), d = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const ctx = cv.getContext("2d");
    ctx.setTransform(d, 0, 0, d, 0, 0);
    return { ctx, w: r.width, h: r.height };
  }
  const hexA = (hex, a) => {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
  };

  /* ---------------- segmented controls ---------------- */
  const segHandlers = {};
  document.querySelectorAll(".seg").forEach((seg) => {
    seg.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      seg.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
      (segHandlers[seg.dataset.group] || (() => {}))(b.dataset.v);
    });
  });
  const segVal = (g) => document.querySelector(`.seg[data-group="${g}"] button.on`).dataset.v;

  /* ---------------- reveal, counters, progress ---------------- */
  const onVisible = new Map();
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      en.target.classList.add("in");
      const f = onVisible.get(en.target);
      if (f) { f(); onVisible.delete(en.target); }
      io.unobserve(en.target);
    });
  }, { threshold: 0.18 });
  document.querySelectorAll(".reveal").forEach((el) => io.observe(el));
  function whenVisible(el, f) { onVisible.set(el, f); io.observe(el); }

  function countUp(el) {
    const end = parseFloat(el.dataset.count), dec = +(el.dataset.dec || 0), suf = el.dataset.suffix || "";
    const t0 = performance.now(), dur = reduce ? 1 : 1400;
    (function step(t) {
      const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = (end * e).toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf;
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }
  document.querySelectorAll("[data-count]").forEach((el) => whenVisible(el, () => countUp(el)));

  const links = [...document.querySelectorAll(".nav .links a")];
  window.addEventListener("scroll", () => {
    const h = document.documentElement;
    $("progress").style.width = (100 * h.scrollTop / (h.scrollHeight - h.clientHeight)) + "%";
    let cur = null;
    links.forEach((a) => { const s = document.querySelector(a.getAttribute("href")); if (s && s.getBoundingClientRect().top < 200) cur = a; });
    links.forEach((a) => a.classList.toggle("on", a === cur));
  }, { passive: true });

  /* ---------------- Bloch sphere ---------------- */
  function project(v, view, cx, cy, R) {
    const [x, y, z] = v;
    const cyw = Math.cos(view.yaw), syw = Math.sin(view.yaw);
    const x1 = x * cyw - y * syw, y1 = x * syw + y * cyw;
    const cp = Math.cos(view.pitch), sp = Math.sin(view.pitch);
    const y2 = y1 * cp - z * sp, z2 = y1 * sp + z * cp;
    return [cx + R * x1, cy - R * z2, y2];
  }
  const bloch = (th, ph) => [Math.sin(th) * Math.cos(ph), Math.sin(th) * Math.sin(ph), Math.cos(th)];

  function drawSphere(cv, view, state, opt) {
    const { ctx, w, h } = fit(cv);
    const cx = w / 2, cy = h / 2, R = Math.min(w, h) * (opt.scale || 0.36);
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R * 1.05);
    g.addColorStop(0, "rgba(255,255,255,0.07)"); g.addColorStop(1, "rgba(255,255,255,0.01)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.16)"; ctx.lineWidth = 1.2; ctx.stroke();

    const curve = (fn, n, base) => {
      let prev = null;
      for (let i = 0; i <= n; i++) {
        const p = project(fn(i / n), view, cx, cy, R);
        if (prev) {
          ctx.strokeStyle = `rgba(255,255,255,${p[2] > 0 ? base * 0.35 : base})`;
          ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
        }
        prev = p;
      }
    };
    ctx.lineWidth = 1;
    [-0.5, 0, 0.5].forEach((lat) => curve((t) => {
      const a = t * Math.PI * 2, r = Math.cos(lat * Math.PI / 2);
      return [r * Math.cos(a), r * Math.sin(a), Math.sin(lat * Math.PI / 2)];
    }, 72, lat === 0 ? 0.32 : 0.14));
    [0, Math.PI / 3, 2 * Math.PI / 3].forEach((lon) => curve((t) => {
      const a = t * Math.PI * 2;
      return [Math.sin(a) * Math.cos(lon), Math.sin(a) * Math.sin(lon), Math.cos(a)];
    }, 72, 0.13));

    const axis = (v, label) => {
      const a = project(v.map((x) => -x), view, cx, cy, R), b = project(v, view, cx, cy, R);
      ctx.setLineDash([3, 4]); ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.setLineDash([]);
      if (label) {
        const l = project(v.map((x) => x * 1.17), view, cx, cy, R);
        ctx.fillStyle = TEXT2; ctx.font = `600 ${Math.max(12, R * 0.12)}px Inter, Segoe UI, sans-serif`;
        ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(label, l[0], l[1]);
      }
    };
    axis([0, 0, 1], "0"); axis([1, 0, 0]); axis([0, 1, 0]);
    const l1 = project([0, 0, -1.17], view, cx, cy, R);
    ctx.fillText("1", l1[0], l1[1]);

    if (opt.trail) {
      opt.trail.forEach((v, i) => {
        const p = project(v, view, cx, cy, R);
        ctx.fillStyle = hexA(Q, (i / opt.trail.length) * 0.5);
        ctx.beginPath(); ctx.arc(p[0], p[1], 1.6 + 1.6 * i / opt.trail.length, 0, 7); ctx.fill();
      });
    }
    const v = bloch(state.theta, state.phi);
    const o = project([0, 0, 0], view, cx, cy, R), t = project(v, view, cx, cy, R);
    const sh = project([v[0], v[1], 0], view, cx, cy, R);
    ctx.setLineDash([2, 4]); ctx.strokeStyle = hexA(Q, 0.45);
    ctx.beginPath(); ctx.moveTo(o[0], o[1]); ctx.lineTo(sh[0], sh[1]); ctx.lineTo(t[0], t[1]); ctx.stroke(); ctx.setLineDash([]);
    ctx.shadowColor = Q; ctx.shadowBlur = 18;
    ctx.strokeStyle = Q; ctx.lineWidth = 3.2; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(o[0], o[1]); ctx.lineTo(t[0], t[1]); ctx.stroke();
    ctx.fillStyle = Q; ctx.beginPath(); ctx.arc(t[0], t[1], Math.max(5, R * 0.045), 0, 7); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(o[0], o[1], 2.5, 0, 7); ctx.fill();
  }

  function dragView(cv, view, onChange) {
    let last = null;
    cv.addEventListener("pointerdown", (e) => { last = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); view.dragging = true; });
    cv.addEventListener("pointermove", (e) => {
      if (!last) return;
      view.yaw -= (e.clientX - last[0]) * 0.01;
      view.pitch = Math.max(-1.2, Math.min(1.2, view.pitch + (e.clientY - last[1]) * 0.01));
      last = [e.clientX, e.clientY]; onChange && onChange();
    });
    const up = () => { last = null; view.dragging = false; };
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  }

  // hero: a precessing qubit with a trail
  const hero = $("heroSphere"), heroView = { yaw: 0.6, pitch: 0.32 }, trail = [];
  dragView(hero, heroView);
  let heroT = 0;
  (function heroLoop() {
    heroT += reduce ? 0 : 0.012;
    if (!heroView.dragging && !reduce) heroView.yaw += 0.0025;
    const st = { theta: 1.05 + 0.55 * Math.sin(heroT * 0.7), phi: heroT * 1.6 };
    trail.push(bloch(st.theta, st.phi)); if (trail.length > 90) trail.shift();
    drawSphere(hero, heroView, st, { trail, scale: 0.38 });
    requestAnimationFrame(heroLoop);
  })();

  // interactive qubit
  const qs = $("qubitSphere"), qView = { yaw: 0.5, pitch: 0.3 };
  const qState = { theta: Math.PI / 3, phi: Math.PI / 6 };
  let qAnim = null, counts = [0, 0];
  const drawQ = () => drawSphere(qs, qView, qState, { scale: 0.36 });
  dragView(qs, qView, drawQ);
  function updProbs() {
    const p0 = Math.cos(qState.theta / 2) ** 2;
    $("p0").textContent = Math.round(p0 * 100) + "%"; $("p1").textContent = Math.round((1 - p0) * 100) + "%";
    $("p0b").style.width = p0 * 100 + "%"; $("p1b").style.width = (1 - p0) * 100 + "%";
  }
  function fromSliders() {
    qState.theta = $("theta").value * Math.PI / 180; qState.phi = $("phi").value * Math.PI / 180;
    $("thetaVal").textContent = $("theta").value + "°"; $("phiVal").textContent = $("phi").value + "°";
    updProbs(); drawQ();
  }
  ["theta", "phi"].forEach((id) => $(id).addEventListener("input", () => { counts = [0, 0]; drawHist(); fromSliders(); }));
  function drawHist() {
    const m = Math.max(1, counts[0], counts[1]), n = counts[0] + counts[1];
    $("h0").style.height = (70 * counts[0] / m) + "px"; $("h1").style.height = (70 * counts[1] / m) + "px";
    $("c0").textContent = counts[0]; $("c1").textContent = counts[1];
    $("histNote").textContent = n ? `${n} measurement${n > 1 ? "s" : ""}: 0 came out ${Math.round(100 * counts[0] / n)}% of the time.` : "No measurements yet.";
  }
  function measure(n, fresh) {
    if (fresh) counts = [0, 0];
    const p0 = Math.cos(($("theta").value * Math.PI / 180) / 2) ** 2;
    let last = 0;
    for (let i = 0; i < n; i++) { last = Math.random() < p0 ? 0 : 1; counts[last]++; }
    drawHist();
    if (qAnim) cancelAnimationFrame(qAnim);
    const from = qState.theta, to = last ? Math.PI : 0, t0 = performance.now();
    (function step(t) {
      const k = Math.min(1, (t - t0) / 380);
      qState.theta = from + (to - from) * (1 - Math.pow(1 - k, 3)); drawQ();
      if (k < 1) qAnim = requestAnimationFrame(step);
      else setTimeout(() => { if (!qAnim) return; fromSliders(); }, 900);
    })(t0);
  }
  $("measure1").onclick = () => measure(1, false);
  $("measure100").onclick = () => measure(100, true);
  $("measureReset").onclick = () => { counts = [0, 0]; drawHist(); };
  fromSliders(); drawHist();

  /* ---------------- encoding tabs ---------------- */
  const FEAT = [0, 1, 2, 3].map((i) => $("f" + i));
  const FNAME = ["blood sugar", "body mass", "age", "pressure"];
  const scaled = () => FEAT.map((el) => (el.value - el.min) / (el.max - el.min));
  const f2 = (v) => v.toFixed(2);
  const ENC_TEXT = {
    angle: `<p>Each number turns one qubit with one gate (RY). Bigger number, bigger turn.</p>
      <p>This gate can only turn the arrow in one flat plane, from 0 at the top to 1 at the bottom. That is why we can draw each qubit as a circle: it is a flat slice of the sphere. 4 numbers need 4 qubits.</p>
      <p>Our project uses this when a patient has at most 4 numbers.</p>`,
    dense: `<p>Each qubit takes two numbers. The first tilts the arrow (RY), the second spins it around the vertical axis (RZ).</p>
      <p>The spin needs the third dimension, so now the arrow moves on the whole sphere. 4 numbers fit into 2 qubits. Our project uses this to put 8 numbers into 4 qubits. You can drag the spheres.</p>
      <p>The spin does not change the chances to see 0 or 1. It changes the phase of β, and later gates can use the phase.</p>`,
    amp: `<p>The numbers are scaled so that their squares add up to 1. Then they become the amplitudes themselves.</p>
      <p>n qubits have 2ⁿ amplitudes, so 4 numbers fit into only 2 qubits, and 30 numbers would fit into 5. The catch: building such a state needs a long circuit.</p>
      <p>Our models do not use this method. It is shown here for comparison.</p>`,
  };
  let encMode = "angle", encItems = [];
  function buildEnc() {
    const v = $("encView"); v.innerHTML = ""; encItems = [];
    $("encText").innerHTML = ENC_TEXT[encMode];
    if (encMode === "amp") {
      v.innerHTML = `<div class="amp-bars">${["00", "01", "10", "11"].map((k, i) =>
        `<div class="amp-row"><div class="k">|${k}⟩</div><div class="tr"><i id="ab${i}"></i></div><div class="v" id="av${i}"></div></div>`).join("")}</div>
        <p class="hint" style="margin-top:16px">2 qubits, 4 amplitudes. Bar = chance to see this result (amplitude squared). Number ${FNAME.map((n, i) => `${i + 1} = ${n}`).join(", ")}.</p>`;
    } else {
      const n = encMode === "angle" ? 4 : 2, g = document.createElement("div");
      g.className = "enc-grid " + (n === 4 ? "g4" : "g2"); v.appendChild(g);
      for (let i = 0; i < n; i++) {
        const d = document.createElement("div"); d.className = "enc-q";
        const nm = encMode === "angle" ? `Qubit ${i + 1} · ${FNAME[i]}` : `Qubit ${i + 1} · ${FNAME[2 * i]} + ${FNAME[2 * i + 1]}`;
        d.innerHTML = `<canvas></canvas><div class="nm">${nm}</div><div class="amp"></div>`;
        g.appendChild(d);
        const it = { cv: d.querySelector("canvas"), amp: d.querySelector(".amp"), angle: 0, phi: 0, target: 0, tphi: 0, view: { yaw: 0.5, pitch: 0.3 } };
        if (encMode === "dense") dragView(it.cv, it.view);
        encItems.push(it);
      }
    }
    updEnc();
  }
  function updEnc() {
    FEAT.forEach((el, i) => ($("f" + i + "v").textContent = el.value));
    const s = scaled();
    if (encMode === "angle") {
      encItems.forEach((it, i) => {
        it.target = Math.PI * s[i];
        const a = Math.cos(it.target / 2), b = Math.sin(it.target / 2);
        it.amp.innerHTML = `α = ${f2(a)}<br>β = ${f2(b)}<br><span>chance of 1:</span> ${Math.round(100 * b * b)}%`;
      });
    } else if (encMode === "dense") {
      encItems.forEach((it, i) => {
        it.target = Math.PI * s[2 * i]; it.tphi = 2 * Math.PI * s[2 * i + 1];
        const a = Math.cos(it.target / 2), b = Math.sin(it.target / 2), deg = Math.round(it.tphi * 180 / Math.PI);
        it.amp.innerHTML = `α = ${f2(a)}<br>β = ${f2(b)} · e<sup>i·${deg}°</sup><br><span>chance of 1:</span> ${Math.round(100 * b * b)}%`;
      });
    } else {
      const x = s.map((v) => 0.1 + 0.9 * v), nrm = Math.hypot(...x);
      x.forEach((v, i) => {
        const a = v / nrm;
        $("ab" + i).style.width = (100 * a * a) + "%";
        $("av" + i).textContent = `${f2(a)}  ·  ${Math.round(100 * a * a)}%`;
      });
    }
  }
  FEAT.forEach((el) => el.addEventListener("input", updEnc));
  segHandlers.enc = (v) => { encMode = v; buildEnc(); };
  buildEnc();
  (function encLoop() {
    encItems.forEach((it) => {
      it.angle += (it.target - it.angle) * 0.15; it.phi += (it.tphi - it.phi) * 0.15;
      if (encMode === "angle") drawDial(it);
      else drawSphere(it.cv, it.view, { theta: it.angle, phi: it.phi }, { scale: 0.33 });
    });
    requestAnimationFrame(encLoop);
  })();
  function drawDial(dl) {
    const { ctx, w, h } = fit(dl.cv), cx = w / 2, cy = h / 2, R = Math.min(w, h) * 0.36;
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(255,255,255,0.15)"; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke();
    ctx.strokeStyle = hexA(Q, 0.25); ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + dl.angle); ctx.stroke();
    ctx.fillStyle = TEXT3; ctx.font = "12px Inter, Segoe UI, sans-serif"; ctx.textAlign = "center";
    ctx.fillText("0", cx, cy - R - 8); ctx.fillText("1", cx, cy + R + 16);
    const x = cx + R * Math.sin(dl.angle), y = cy - R * Math.cos(dl.angle);
    ctx.shadowColor = Q; ctx.shadowBlur = 12; ctx.strokeStyle = Q; ctx.lineWidth = 3; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y); ctx.stroke();
    ctx.fillStyle = Q; ctx.beginPath(); ctx.arc(x, y, 4.5, 0, 7); ctx.fill(); ctx.shadowBlur = 0;
  }

  /* ---------------- pipeline ---------------- */
  const pipe = $("pipe");
  const blocks = [
    { x: 10, label: "Patient", sub: "medical numbers", fixed: "n" },
    { x: 182, label: "Prepare", sub: "fill gaps, scale", fixed: "c" },
    { x: 354, label: "Shrink", key: "shrink", c: "PCA / autoencoder", q: "quantum autoencoder" },
    { x: 526, label: "Compare", key: "compare", c: "RBF or none", q: "kernel or SWAP" },
    { x: 698, label: "Decide", key: "decide", c: "neural network", q: "quantum classifier" },
    { x: 870, label: "Answer", sub: "sick or healthy", fixed: "n", w: 125 },
  ];
  const mode = { shrink: "q", compare: "q", decide: "q" };
  const info = {
    shrink: { q: "<b>Quantum autoencoder.</b> Squeezes the patient from 4 qubits into 2 qubits. We showed it keeps the important information: the score stays the same (0.9914 vs 0.9913 on breast cancer).",
      c: "<b>PCA / classical autoencoder.</b> Makes the list of numbers shorter with normal math." },
    compare: { q: "<b>Quantum compare (kernel or SWAP test).</b> Puts two patients into qubits and measures how much the two quantum states overlap. Similar patients overlap a lot. It matched or beat the classical kernel on both datasets.",
      c: "<b>Classical compare, or no compare step.</b> The RBF kernel measures how close two patients are with a normal distance formula." },
    decide: { q: "<b>Quantum classifier (VQC).</b> A small circuit with 45 learned numbers. It reached 0.9952 on breast cancer, next to a neural network with 513 numbers.",
      c: "<b>Neural network.</b> The classic choice. Strong, but with hundreds of learned numbers." },
  };
  function canFlip(k) { const m = { ...mode }; m[k] = m[k] === "q" ? "c" : "q"; return !!COMBOS[comboKey(m)]; }
  function drawPipe() {
    let s = "";
    for (let i = 0; i < blocks.length - 1; i++) {
      const a = blocks[i], b = blocks[i + 1];
      s += `<line x1="${a.x + (a.w || 135)}" y1="115" x2="${b.x}" y2="115" stroke="${LINE}" stroke-width="2"/>`;
    }
    blocks.forEach((b) => {
      const m = b.fixed || mode[b.key], col = m === "q" ? Q : m === "c" ? C : "#3a4152";
      const fill = m === "q" ? "rgba(244,114,48,0.13)" : m === "c" ? "rgba(74,147,236,0.13)" : "#1b1f2a";
      const w = b.w || 135, sub = b.sub || b[m];
      s += `<g class="blk" data-k="${b.key || ""}" style="cursor:${b.key ? (canFlip(b.key) ? "pointer" : "not-allowed") : "default"}">
        <rect x="${b.x}" y="70" width="${w}" height="90" rx="12" fill="${fill}" stroke="${col}" stroke-width="${b.key ? 2 : 1.2}"/>
        <text x="${b.x + w / 2}" y="108" fill="#eef0f4" font-size="17" font-weight="650" text-anchor="middle">${b.label}</text>
        <text x="${b.x + w / 2}" y="132" fill="${b.key ? col : TEXT2}" font-size="12.5" text-anchor="middle">${sub}</text>
        ${b.key ? `<text x="${b.x + w / 2}" y="190" fill="${TEXT3}" font-size="11.5" text-anchor="middle">${canFlip(b.key) ? "click to switch" : "locked: not built"}</text>` : ""}
      </g>`;
    });
    s += `<g id="pdots"></g>`;
    pipe.innerHTML = s;
    pipe.querySelectorAll(".blk").forEach((g) => g.addEventListener("click", () => {
      const k = g.dataset.k; if (!k || !canFlip(k)) return;
      mode[k] = mode[k] === "q" ? "c" : "q"; drawPipe(); $("pipeInfo").innerHTML = info[k][mode[k]];
      insideKey = k; drawInside(); drawH2H();
    }));
  }
  // which real models were built for each switch setting: shrink, compare, decide (q = quantum, c = classical or no such step)
  const COMBOS = {
    ccc: { n: "All classical", ids: ["mlp", "mlp_matched", "svm_rbf", "rbf|input", "fourier"] },
    cqc: { n: "Quantum kernel, classical SVM decides", ids: ["iqp|input", "projected|input", "trainable|input"] },
    ccq: { n: "Quantum classifier on its own", ids: ["vqc_basic_ring_z", "vqc_basic_none_z", "vqc_reup_ring_z+zz", "vqc_reup_none_z+zz", "vqc_corr_ring_z+zz", "vqc_corr_none_z+zz", "vqc_corr_ring_z+zz_bal", "1_enc_vqc"] },
    cqq: { n: "Quantum compare (SWAP test) and quantum classifier", ids: ["3_enc_swap_vqc"] },
    qcq: { n: "Quantum autoencoder and quantum classifier", ids: ["2_qsae_vqc_joint", "2_qsae_vqc_stagewise", "2_qsae_vqc_joint_dephased", "7_resource_matched_no_swap", "6_qsae_measured_vqc"] },
    qqq: { n: "Everything quantum", ids: ["4_qsae_swap_vqc_joint", "4_qsae_swap_vqc_stagewise", "4_qsae_swap_vqc_joint_dephased", "4_ref_fixed_sample", "4_ref_class_medoid", "5_hybrid_qae_measured_kernel_vqc"] },
  };
  const ORDER = ["qqq", "qcq", "cqq", "ccq", "cqc", "ccc"];
  const comboKey = (m) => m.shrink + m.compare + m.decide;
  const bestOf = (ds, key) => D[ds].models.filter((x) => COMBOS[key].ids.includes(x.id)).sort((a, b) => b.auc - a.auc)[0];
  function drawH2H() {
    const key = comboKey(mode);
    $("combo").innerHTML = [["wdbc", "Breast cancer"], ["pima", "Diabetes"]].map(([ds, n]) => {
      const b = bestOf(ds, key);
      return `<div><span class="cn">${n}</span>ROC-AUC <b>${b.auc.toFixed(4)}</b><i>·</i>AP <b>${b.ap.toFixed(4)}</b><i>·</i>MCC <b>${b.mcc.toFixed(4)}</b><i>·</i>F1 <b>${b.f1.toFixed(4)}</b>${b.params ? `<i>·</i><b>${b.params}</b> learned numbers` : ""}</div>`;
    }).join("");
  }
  drawPipe();
  $("pipeInfo").innerHTML = "Click Shrink, Compare or Decide to switch between the quantum and the classical version. Below you see what is inside the block.";
  const pdots = Array.from({ length: 9 }, (_, i) => ({ t: i / 9 }));
  (function pipeLoop() {
    const g = pipe.querySelector("#pdots");
    if (g) {
      let s = "";
      pdots.forEach((d) => {
        d.t = (d.t + (reduce ? 0 : 0.0018)) % 1;
        const x = 10 + d.t * 985;
        let col = "#cfd3dc";
        blocks.forEach((b) => { if (b.key && x > b.x + 70) col = mode[b.key] === "q" ? Q : C; });
        s += `<circle cx="${x}" cy="115" r="4.5" fill="${col}" opacity="0.95"/>`;
      });
      g.innerHTML = s;
    }
    requestAnimationFrame(pipeLoop);
  })();

  /* ---------------- inside the blocks ---------------- */
  const WY = [48, 92, 136, 180];
  const wires = (x1, x2, col = "#59627a", ys = WY) => ys.map((y, i) =>
    `<line x1="${x1}" x2="${x2}" y1="${y}" y2="${y}" stroke="${col}" stroke-width="1.5"/><text x="${x1 - 6}" y="${y + 4}" fill="${TEXT3}" font-size="11" text-anchor="end">q${i + 1}</text>`).join("");
  const gate = (x, y, t, w = 30, col = Q) =>
    `<rect x="${x - w / 2}" y="${y - 12}" width="${w}" height="24" rx="5" fill="#2a1f1a" stroke="${col}" stroke-width="1.3"/><text x="${x}" y="${y + 4}" fill="#eef0f4" font-size="10.5" text-anchor="middle">${t}</text>`;
  const meter = (x, y) => `<rect x="${x - 15}" y="${y - 12}" width="30" height="24" rx="5" fill="#1b1f2a" stroke="#8a93a6"/><path d="M${x - 9} ${y + 6} A9 9 0 0 1 ${x + 9} ${y + 6}" fill="none" stroke="#cfd3dc" stroke-width="1.3"/><line x1="${x}" y1="${y + 6}" x2="${x + 7}" y2="${y - 6}" stroke="#cfd3dc" stroke-width="1.3"/>`;
  const txt = (x, y, t, col = TEXT2, size = 12, anchor = "middle", weight = 400) => `<text x="${x}" y="${y}" fill="${col}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}">${t}</text>`;
  function net(layers, xs, cy, gap, hi) {
    let s = "";
    const pos = layers.map((n, li) => Array.from({ length: n }, (_, j) => [xs[li], cy + (j - (n - 1) / 2) * gap]));
    for (let li = 0; li < layers.length - 1; li++)
      pos[li].forEach((a) => pos[li + 1].forEach((b) => (s += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="rgba(74,147,236,0.22)" stroke-width="1"/>`)));
    pos.forEach((col, li) => col.forEach(([x, y]) => (s += `<circle cx="${x}" cy="${y}" r="${li === hi ? 9 : 7}" fill="${li === hi ? C : "#1f3350"}" stroke="${C}" stroke-width="1.4"/>`)));
    return s;
  }
  const INSIDE = {
    shrink: {
      name: "Shrink",
      c: () => net([6, 4, 2, 4, 6], [50, 140, 230, 320, 410], 112, 30, 2) +
        txt(50, 225, "6 numbers in") + txt(230, 225, "2 numbers kept", C, 12, "middle", 600) + txt(410, 225, "6 rebuilt"),
      cp: "A classical autoencoder squeezes the numbers through a narrow middle layer and learns to rebuild them. The middle layer is the short version of the patient.",
      q: () => wires(40, 300, "#59627a", WY.slice(2)) + wires(40, 445, Q, WY.slice(0, 2)) +
        WY.map((y) => gate(75, y, "RY")).join("") +
        `<rect x="120" y="28" width="95" height="172" rx="10" fill="#2a1f1a" stroke="${Q}" stroke-width="1.6"/>` + txt(167, 108, "U(θ)", "#eef0f4", 15, "middle", 650) + txt(167, 128, "trainable", TEXT2, 11) +
        WY.slice(0, 2).map((y) => `<line x1="215" x2="445" y1="${y}" y2="${y}" stroke="#ffd2b8" stroke-width="2" class="flow"/>`).join("") +
        WY.slice(2).map((y) => meter(300, y)).join("") +
        txt(340, 30, "kept: 2 qubits go on", Q, 12, "middle", 600) + txt(300, 222, "trash: should read 0", TEXT2, 12),
      qp: "A trainable circuit moves the important information into 2 qubits and pushes the other 2 towards 0. In our tests the 2 kept qubits did as well as all 4 (0.9914 vs 0.9913 on breast cancer).",
    },
    compare: {
      name: "Compare",
      c: () => {
        let s = "";
        for (let i = 0; i <= 5; i++) s += `<line x1="${40 + i * 36}" x2="${40 + i * 36}" y1="30" y2="210" stroke="#232838"/><line x1="40" x2="220" y1="${30 + i * 36}" y2="${30 + i * 36}" stroke="#232838"/>`;
        s += `<line x1="85" y1="165" x2="185" y2="70" stroke="#cfd3dc" stroke-dasharray="4 4" stroke-width="1.5"/>` + txt(145, 128, "d", "#eef0f4", 14, "middle", 650);
        s += `<circle cx="85" cy="165" r="9" fill="${H}"/><circle cx="185" cy="70" r="9" fill="${S}"/>` + txt(85, 190, "patient A") + txt(185, 55, "patient B");
        s += txt(345, 105, "similarity = e<tspan baseline-shift='super' font-size='10'>−γ·d²</tspan>", "#eef0f4", 15, "middle", 650) + txt(345, 132, "close patients → near 1") + txt(345, 152, "far patients → near 0");
        return s;
      },
      cp: "The RBF kernel measures the straight-line distance between two patients and turns it into a similarity from 0 to 1. A classical SVM then uses all these similarities.",
      q: () => wires(40, 330) +
        `<rect x="70" y="28" width="80" height="172" rx="10" fill="#2a1f1a" stroke="${Q}" stroke-width="1.6"/>` + txt(110, 112, "load A", "#eef0f4", 13, "middle", 650) +
        `<rect x="175" y="28" width="90" height="172" rx="10" fill="#2a1f1a" stroke="${Q}" stroke-width="1.6"/>` + txt(220, 104, "load B", "#eef0f4", 13, "middle", 650) + txt(220, 122, "backwards", TEXT2, 11) +
        WY.map((y) => meter(305, y)).join("") +
        txt(395, 100, "chance of", TEXT2, 12) + txt(395, 120, "0000", Q, 16, "middle", 650) + txt(395, 140, "= similarity", TEXT2, 12) + txt(220, 228, "same patient → all qubits come back to 0", TEXT2, 12),
      qp: "The quantum kernel loads patient A, then runs the circuit for patient B backwards. If the two are alike, the qubits return to 0000. Best quantum kernel on breast cancer: 0.9944, classical RBF kernel: 0.9930.",
    },
    decide: {
      name: "Decide",
      c: () => net([8, 10, 1], [60, 230, 400], 112, 20, 1) + txt(60, 222, "8 numbers") + txt(230, 222, "64 hidden units (10 drawn)", C, 12, "middle", 600) + txt(400, 140, "score"),
      cp: "A neural network multiplies the numbers by many learned weights in a hidden layer. The best one has 513 learned numbers on breast cancer and 641 on diabetes.",
      q: () => {
        let s = wires(40, 380) + WY.map((y) => gate(65, y, "enc", 34)).join("");
        [110, 200, 290].forEach((x0) => {
          s += `<rect x="${x0 - 8}" y="26" width="84" height="176" rx="8" fill="none" stroke="rgba(244,114,48,0.35)" stroke-dasharray="3 3"/>`;
          s += WY.map((y) => gate(x0 + 14, y, "R", 22)).join("");
          [[0, 1, 44], [1, 2, 52], [2, 3, 60]].forEach(([a, b, dx]) => {
            s += `<line x1="${x0 + dx}" x2="${x0 + dx}" y1="${WY[a]}" y2="${WY[b]}" stroke="#ffd2b8" stroke-width="1.3"/><circle cx="${x0 + dx}" cy="${WY[a]}" r="3.5" fill="#ffd2b8"/><circle cx="${x0 + dx}" cy="${WY[b]}" r="6" fill="none" stroke="#ffd2b8" stroke-width="1.3"/>`;
          });
        });
        s += txt(200, 18, "trainable layer × 3", Q, 12, "middle", 600) + WY.map((y) => meter(400, y)).join("");
        s += `<line x1="418" y1="114" x2="440" y2="114" stroke="#cfd3dc" stroke-width="1.5"/>` + txt(440, 230, "→ tiny formula → score", TEXT2, 12, "end");
        return s;
      },
      qp: "The circuit encodes the patient, then applies 3 layers of trainable turns (R) and links between neighbour qubits. Measuring gives a few numbers, and a tiny formula makes the score. 45 learned numbers in total.",
    },
  };
  let insideKey = "decide";
  function drawInside() {
    const d = INSIDE[insideKey];
    $("insideName").textContent = d.name;
    $("insideC").querySelector("svg").innerHTML = d.c(); $("insideC").querySelector("p").textContent = d.cp;
    $("insideQ").querySelector("svg").innerHTML = d.q(); $("insideQ").querySelector("p").textContent = d.qp;
    $("insideC").classList.toggle("on", mode[insideKey] === "c");
    $("insideQ").classList.toggle("on", mode[insideKey] === "q");
  }
  drawInside(); drawH2H();

  /* ---------------- doctor game ---------------- */
  const sw = $("swarm");
  let doc = null, docThr = 0.5, dragging = false;
  function layoutDoc(ds) {
    const P = D[ds].patients, sc = P.score, lo = Math.min(...sc), hi = Math.max(...sc);
    const norm = (v) => (v - lo) / (hi - lo);
    const pts = sc.map((v, i) => ({ x: norm(v), sick: P.sick[i], px: 0, off: 0 }));
    doc ={ ds, pts, best: norm(P.threshold), model: P.model };
  }
  function packPixels(w) {
    const r = w < 600 ? 3.4 : 5.2, d = r * 2.1; doc.r = r - 0.2;
    [1, 0].forEach((cls) => {
      const placed = [];
      doc.pts.filter((p) => p.sick === cls).sort((a, b) => a.x - b.x).forEach((p) => {
        const px = 30 + p.x * (w - 60);
        for (let k = 0; k < 240; k++) {
          const off = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * d * 0.55;
          if (!placed.some((q) => (q.px - px) ** 2 + (q.off - off) ** 2 < d * d)) { p.px = px; p.off = off; break; }
        }
        placed.push(p);
      });
    });
    doc.w = w;
  }
  let docAnim = 0;
  function drawDoc() {
    const { ctx, w, h } = fit(sw);
    if (doc.w !== w) packPixels(w);
    ctx.clearRect(0, 0, w, h);
    const yS = h * 0.3, yH = h * 0.72, tx = 30 + docThr * (w - 60);
    ctx.fillStyle = "rgba(255,107,107,0.06)"; ctx.fillRect(tx, 0, w - tx, h);
    ctx.fillStyle = TEXT3; ctx.font = "12px Inter, Segoe UI, sans-serif"; ctx.textAlign = "left";
    ctx.fillText("really sick", 4, yS - 52); ctx.fillText("really healthy", 4, yH - 52);
    ctx.fillText("lower risk score", 30, h - 8); ctx.textAlign = "right"; ctx.fillText("higher risk score", w - 30, h - 8);
    const e = Math.min(1, docAnim);
    let tp = 0, fn = 0, fp = 0, tn = 0;
    doc.pts.forEach((p) => {
      const flagged = p.x >= docThr, base = p.sick ? yS : yH, col = p.sick ? S : H;
      if (p.sick) flagged ? tp++ : fn++; else flagged ? fp++ : tn++;
      const y = base + p.off * e;
      ctx.beginPath(); ctx.arc(p.px, y, doc.r, 0, 7);
      if (flagged) { ctx.fillStyle = col; ctx.fill(); }
      else { ctx.fillStyle = hexA(col, 0.18); ctx.fill(); ctx.strokeStyle = hexA(col, 0.85); ctx.lineWidth = 1.3; ctx.stroke(); }
    });
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(tx, 10); ctx.lineTo(tx, h - 26); ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.roundRect(tx - 46, 2, 92, 22, 11); ctx.fill();
    ctx.fillStyle = "#111"; ctx.textAlign = "center"; ctx.font = "600 12px Inter, Segoe UI, sans-serif"; ctx.fillText("drag me", tx, 17);
    ctx.fillStyle = "rgba(255,255,255,0.75)"; ctx.font = "12px Inter, Segoe UI, sans-serif"; ctx.textAlign = "left";
    ctx.fillText("called sick", tx + 8, h - 30);
    $("ctp").textContent = tp; $("cfn").textContent = fn; $("cfp").textContent = fp; $("ctn").textContent = tn;
  }
  function docLoop() { if (docAnim < 1) { docAnim += 0.04; drawDoc(); requestAnimationFrame(docLoop); } else drawDoc(); }
  function setDoc(ds) {
    layoutDoc(ds); docThr = 0.5; docAnim = 0; doc.w = 0;
    const P = D[ds].patients, n = P.sick.length, ns = P.sick.reduce((a, b) => a + b, 0);
    $("docNote").textContent = `${n} test patients (${ns} really sick) that the model never saw while learning. Model: ${P.model}. ` +
      `The model's own line was chosen on separate validation patients.`;
    docLoop();
  }
  function thrFromEvent(e) {
    const r = sw.getBoundingClientRect();
    // through the hook, so a mirrored copy (mirror.js) gets the exact value, not a screen position
    window.QMC_UI.docSet(Math.max(0, Math.min(1, (e.clientX - r.left - 30) / (r.width - 60))));
  }
  sw.addEventListener("pointerdown", (e) => { dragging = true; sw.setPointerCapture(e.pointerId); thrFromEvent(e); });
  sw.addEventListener("pointermove", (e) => { if (dragging) thrFromEvent(e); });
  sw.addEventListener("pointerup", () => (dragging = false));
  $("docBest").onclick = () => {
    const from = docThr, to = doc.best, t0 = performance.now();
    (function step(t) { const k = Math.min(1, (t - t0) / 600); docThr = from + (to - from) * (1 - Math.pow(1 - k, 3)); drawDoc(); if (k < 1) requestAnimationFrame(step); })(t0);
  };
  segHandlers.docds = setDoc;
  // small hooks for the presenter script (presenter.js); unused otherwise
  window.QMC_UI = {
    setBlock(k, v) { if (mode[k] === v) { $("pipeInfo").innerHTML = info[k][v]; insideKey = k; drawInside(); drawPipe(); drawH2H(); return; }
      mode[k] = v; drawPipe(); drawH2H(); $("pipeInfo").innerHTML = info[k][v]; insideKey = k; drawInside(); },
    docSet(v) { docThr = v; drawDoc(); },
    docTo(to, ms = 900) { const from = docThr, t0 = performance.now(); (function step(t) { const k = Math.min(1, (t - t0) / ms); docThr = from + (to - from) * (1 - Math.pow(1 - k, 3)); drawDoc(); if (k < 1) requestAnimationFrame(step); })(t0); },
  };
  whenVisible(sw, () => setDoc("wdbc"));
  layoutDoc("wdbc");

  /* ---------------- leaderboard ---------------- */
  const board = $("board"), ROWH = 34, rowEls = {};
  const METRIC_NAME = { auc: "ROC-AUC", ap: "AP", mcc: "MCC", f1: "F1" };
  const METRIC_HINT = {
    auc: "ROC-AUC: the chance that a sick patient gets a higher risk score than a healthy one. 1 is perfect, 0.5 is a coin flip.",
    ap: "AP: how often the model is right when it says sick, averaged over all levels of finding sick patients.",
    mcc: "MCC: one number for all four kinds of answers (found, missed, false alarm, correct). 1 is perfect, 0 is random.",
    f1: "F1: the balance between finding sick patients and being right when we say sick.",
  };
  function drawBoard() {
    const ds = segVal("rkds"), m = segVal("rkm"), n = +segVal("rkn");
    const all = D[ds].models.slice().sort((a, b) => b[m] - a[m]);
    const show = all.slice(0, n);
    const zoom = segVal("rkz") === "zoom";
    const lo = Math.min(...show.map((x) => x[m])), hi = Math.max(...show.map((x) => x[m]));
    const pad = (hi - lo) * 0.12 || 0.01;
    const a = zoom ? lo - pad : (m === "auc" ? 0.5 : 0), b = zoom ? hi + pad * 0.4 : 1;
    const pmax = Math.max(...D[ds].models.map((x) => x.params || 0));
    const pos = (v) => (100 * (v - a) / (b - a));
    const ids = new Set(show.map((x) => ds + x.id));
    Object.entries(rowEls).forEach(([k, el]) => { if (!ids.has(k)) { el.style.opacity = 0; el.style.pointerEvents = "none"; } });
    show.forEach((x, i) => {
      const key = ds + x.id;
      let el = rowEls[key];
      if (!el) {
        el = document.createElement("div"); el.className = "row " + x.tech;
        el.innerHTML = `<div class="rk"></div><div class="nm"></div><div class="track"><div class="stick"></div><div class="pt"></div></div><div class="v"></div><div class="w"></div>`;
        el.style.top = (ROWH * (show.length + 2)) + "px"; el.style.opacity = 0;
        board.appendChild(el); rowEls[key] = el;
        el.querySelector(".pt").style.left = "0%"; el.querySelector(".stick").style.width = "0%";
        el.getBoundingClientRect();
      }
      el.style.opacity = 1; el.style.pointerEvents = "auto"; el.style.top = (i * ROWH) + "px";
      el.querySelector(".rk").textContent = i + 1;
      el.querySelector(".nm").textContent = x.name; el.querySelector(".nm").title = x.name;
      el.querySelector(".v").textContent = x[m].toFixed(4);
      const w = el.querySelector(".w");
      if (x.params) { w.className = "w"; w.innerHTML = `<b style="width:${Math.max(2, 56 * x.params / pmax)}px"></b>${x.params}`; w.title = x.params_kind === "kernel" ? `${x.params} numbers: the kept training patients (support vectors) and their weights, average of 10 test rounds, counted the same way as for the classical SVM` : `${x.params} learned numbers`; }
      else { w.className = "w none"; w.textContent = "–"; w.title = "Kernel model: it keeps training patients instead of learned weights, so there is no comparable count."; }
      el.querySelector(".pt").style.left = pos(x[m]) + "%"; el.querySelector(".stick").style.width = pos(x[m]) + "%";
    });
    board.style.height = (show.length * ROWH) + "px";
    const t = $("rkAxis").querySelector(".ticks"); t.innerHTML = "";
    const step = niceStep((b - a) / 5);
    for (let v = Math.ceil(a / step) * step; v <= b; v += step) t.innerHTML += `<span style="left:${pos(v)}%">${v.toFixed(Math.max(2, -Math.floor(Math.log10(step) + 1e-9)))}</span>`;
    const withW = all.filter((x) => x.params && x.params_kind !== "kernel");
    const bq = withW.find((x) => x.tech === "quantum"), bc = withW.find((x) => x.tech === "classical");
    const ratio = Math.round(bc.params / bq.params * 10) / 10;
    $("rkCallout").textContent = bq[m] >= bc[m]
      ? `Best quantum ${bq[m].toFixed(4)} beats best classical ${bc[m].toFixed(4)} with ${ratio}x fewer learned numbers`
      : `Gap only ${(bc[m] - bq[m]).toFixed(4)}: quantum ${bq[m].toFixed(4)} with ${bq.params} numbers, classical ${bc[m].toFixed(4)} with ${bc.params} (${ratio}x more)`;
    $("rkHint").textContent = METRIC_HINT[m] + (zoom ? " Zoomed in: tiny differences look big here." : ` True scale from ${m === "auc" ? "0.5 (coin flip)" : "0"} to 1: this is how big the differences really are.`);
  }
  function niceStep(r) { const p = Math.pow(10, Math.floor(Math.log10(r))); const f = r / p; return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p; }
  segHandlers.rkds = () => { Object.values(rowEls).forEach((e) => e.remove()); for (const k in rowEls) delete rowEls[k]; drawBoard(); };
  segHandlers.rkm = drawBoard; segHandlers.rkn = drawBoard; segHandlers.rkz = drawBoard;
  whenVisible(board, drawBoard);

  /* ---------------- brains ---------------- */
  function fillBrain(id, n, col) {
    const el = $(id); el.innerHTML = "";
    for (let i = 0; i < n; i++) { const c = document.createElement("i"); c.style.background = col; el.appendChild(c); }
    [...el.children].forEach((c, i) => setTimeout(() => c.classList.add("in"), reduce ? 0 : 200 + i * (id === "brainQ" ? 18 : 3)));
  }
  const DSFULL = { wdbc: "breast cancer", pima: "diabetes" };
  function drawBrains() {
    const ds = segVal("scds"), M = D[ds].models.filter((x) => x.params && x.params_kind !== "kernel").sort((a, b) => b.auc - a.auc);
    const q = M.find((x) => x.tech === "quantum"), c = M.find((x) => x.tech === "classical");
    $("brainQh").textContent = `Quantum classifier: ${q.params} numbers`;
    $("brainQp").textContent = `ROC-AUC ${q.auc.toFixed(4)} on ${DSFULL[ds]} (${q.name})`;
    $("brainCh").textContent = `${/neural/i.test(c.name) ? "Neural network" : "Classical model"}: ${c.params} numbers`;
    $("brainCp").textContent = `ROC-AUC ${c.auc.toFixed(4)} on ${DSFULL[ds]}, ${Math.round(c.params / q.params * 10) / 10}x more numbers to learn`;
    fillBrain("brainQ", q.params, Q); fillBrain("brainC", c.params, C);
  }
  whenVisible($("brains"), drawBrains);

  /* ---------------- params scatter ---------------- */
  const tip = $("tip");
  function showTip(e, html) { tip.innerHTML = html; tip.style.opacity = 1; tip.style.left = (e.clientX + 14) + "px"; tip.style.top = (e.clientY + 14) + "px"; }
  const hideTip = () => (tip.style.opacity = 0);
  function drawScatter() {
    const svg = $("scatter"), ds = segVal("scds");
    const W = svg.clientWidth, Hh = svg.clientHeight, L = 60, R = 30, T = 20, B = 46;
    svg.setAttribute("viewBox", `0 0 ${W} ${Hh}`);
    const ms = D[ds].models.filter((m) => m.params);
    const ys = ms.map((m) => m.auc), y0 = Math.min(...ys) - 0.01, y1 = Math.max(...ys) + 0.006;
    const X = (p) => L + (Math.log10(p) - Math.log10(4)) / (Math.log10(1000) - Math.log10(4)) * (W - L - R);
    const Y = (v) => T + (1 - (v - y0) / (y1 - y0)) * (Hh - T - B);
    let s = "";
    [5, 10, 20, 50, 100, 200, 500, 1000].forEach((p) => {
      s += `<line x1="${X(p)}" x2="${X(p)}" y1="${T}" y2="${Hh - B}" stroke="${LINE}"/><text x="${X(p)}" y="${Hh - B + 18}" fill="${TEXT3}" font-size="12" text-anchor="middle">${p}</text>`;
    });
    const st = niceStep((y1 - y0) / 5);
    for (let v = Math.ceil(y0 / st) * st; v <= y1; v += st) s += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="${LINE}"/><text x="${L - 8}" y="${Y(v) + 4}" fill="${TEXT3}" font-size="12" text-anchor="end">${v.toFixed(Math.max(2, -Math.floor(Math.log10(st) + 1e-9)))}</text>`;
    s += `<text x="${(L + W - R) / 2}" y="${Hh - 6}" fill="${TEXT2}" font-size="13" text-anchor="middle">learned numbers (model size, log scale)</text>`;
    s += `<text transform="translate(16 ${(T + Hh - B) / 2}) rotate(-90)" fill="${TEXT2}" font-size="13" text-anchor="middle">ROC-AUC</text>`;
    const bq = ms.filter((m) => m.tech === "quantum").sort((a, b) => b.auc - a.auc)[0];
    const bc = ms.filter((m) => m.tech === "classical").sort((a, b) => b.auc - a.auc)[0];
    ms.slice().sort((a, b) => (a.tech === "quantum") - (b.tech === "quantum")).forEach((m, i) => {
      const col = m.tech === "quantum" ? Q : C;
      s += `<circle class="sd" data-i="${D[ds].models.indexOf(m)}" cx="${X(m.params)}" cy="${Y(m.auc)}" r="${m === bq || m === bc ? 9 : 6.5}" fill="${col}" fill-opacity="${m.tech === "quantum" ? 0.95 : 0.8}" stroke="#171b25" stroke-width="2" style="transition:r .2s"/>`;
    });
    [[bq, Q, "best quantum", -18], [bc, C, "best classical", 26]].forEach(([m, col, lab, dy]) => {
      const x = X(m.params), y = Y(m.auc), left = x > W * 0.6;
      s += `<text x="${x + (left ? -14 : 14)}" y="${y + dy}" fill="${col}" font-size="13" font-weight="650" text-anchor="${left ? "end" : "start"}">${W < 600 ? m.params + " · " + m.auc.toFixed(4) : lab + ": " + m.params + " numbers, " + m.auc.toFixed(4)}</text>`;
    });
    svg.innerHTML = s;
    svg.querySelectorAll(".sd").forEach((c) => {
      const m = D[ds].models[+c.dataset.i];
      c.addEventListener("pointermove", (e) => { c.setAttribute("r", 10); showTip(e, `<b>${m.name}</b>${m.tech} · ${m.params} ${m.params_kind === "kernel" ? "numbers (support vectors)" : "learned numbers"}<br>ROC-AUC ${m.auc.toFixed(4)}`); });
      c.addEventListener("pointerleave", () => { c.setAttribute("r", 6.5); hideTip(); });
    });
  }
  segHandlers.scds = () => { drawScatter(); drawBrains(); };
  whenVisible($("scatter"), drawScatter);

  /* ---------------- few-shot ---------------- */
  const FS_NAMES = { svm_rbf: "Classical kernel (SVM)", mlp_matched: "Small neural network",
    quantum_kernel: "Quantum kernel", vqc_corr: "Quantum classifier (correlation)", vqc_reup: "Quantum classifier (re-upload)",
    "1_enc_vqc": "Quantum chain", "2_qsae_vqc_joint": "Quantum chain with compression" };
  const fsEls = {};
  function drawFew() {
    const ds = segVal("fsds"), F = D[ds].fewshot, k = +$("fsSlider").value, n = F.n[k];
    $("fsN").innerHTML = `${n}<small>training patients</small>`;
    const rows = Object.entries(F.models).map(([id, v]) => ({ id, tech: v.tech, auc: v.auc[k] })).sort((a, b) => b.auc - a.auc);
    const allv = Object.values(F.models).flatMap((v) => v.auc), lo = Math.min(...allv) - 0.01, hi = Math.max(...allv);
    const box = $("fsRows");
    Object.keys(fsEls).forEach((key) => { if (!key.startsWith(ds)) { fsEls[key].remove(); delete fsEls[key]; } });
    rows.forEach((r, i) => {
      const key = ds + r.id;
      let el = fsEls[key];
      if (!el) {
        el = document.createElement("div"); el.className = "fs-row " + r.tech;
        el.innerHTML = `<div class="nm">${FS_NAMES[r.id] || r.id}</div><div><div class="bar" style="width:0"></div></div><div class="v"></div>`;
        box.appendChild(el); fsEls[key] = el; el.style.top = (i * 40) + "px"; el.getBoundingClientRect();
      }
      el.style.top = (i * 40) + "px";
      el.classList.toggle("lead", i === 0);
      el.querySelector(".bar").style.width = (100 * (r.auc - lo) / (hi - lo)) + "%";
      el.querySelector(".v").textContent = r.auc.toFixed(3);
    });
    box.style.height = rows.length * 40 + "px";
    const top = rows[0], bestC = rows.find((r) => r.tech === "classical");
    $("fsNote").innerHTML = top.tech === "quantum"
      ? `With ${n} patients the leader is <b style="color:var(--q)">${FS_NAMES[top.id]}</b> (${top.auc.toFixed(3)}), ahead of the best classical model (${bestC.auc.toFixed(3)}).`
      : `With ${n} patients the classical models catch up: ${FS_NAMES[top.id]} leads with ${top.auc.toFixed(3)}. The quantum advantage in this test is at 32 and 64 patients.`;
  }
  $("fsSlider").addEventListener("input", drawFew);
  segHandlers.fsds = drawFew;
  whenVisible($("fsRows"), drawFew);

  /* ---------------- coherent vs measured chains ---------------- */
  const ch = $("chains");
  const lanes = [
    { y: 85, title: "Quantum all the way", blocks: [["Encode", 150], ["Compress", 370], ["Classify", 600], ["Score", 830]], measure: null },
    { y: 225, title: "Measured in the middle", blocks: [["Encode", 150], ["Compress", 330], ["MEASURE", 500], ["Re-encode", 670], ["Classify", 830]], measure: 500 },
  ];
  let chS = "";
  lanes.forEach((ln) => {
    chS += `<text x="20" y="${ln.y - 48}" fill="${TEXT2}" font-size="14" font-weight="600">${ln.title}</text>`;
    chS += `<line x1="40" x2="960" y1="${ln.y}" y2="${ln.y}" stroke="${LINE}" stroke-width="2"/>`;
    ln.blocks.forEach(([t, x]) => {
      const m = t === "MEASURE";
      chS += `<rect x="${x - 62}" y="${ln.y - 26}" width="124" height="52" rx="10" fill="${m ? "#2a1d1d" : "rgba(244,114,48,0.12)"}" stroke="${m ? "#ff6b6b" : Q}" stroke-width="1.6"/>`;
      chS += `<text x="${x}" y="${ln.y + 5}" fill="${m ? "#ff8a8a" : "#eef0f4"}" font-size="14" font-weight="600" text-anchor="middle">${t}</text>`;
    });
  });
  chS += `<g id="orbs"></g>`;
  ch.innerHTML = chS;
  const orbsG = ch.querySelector("#orbs");
  const shards = Array.from({ length: 14 }, (_, i) => ({ a: (i / 14) * Math.PI * 2 + Math.random() * 0.4, sp: 0.6 + Math.random() * 1.2, keep: i % 3 === 0 }));
  let chT = 0;
  (function chainLoop() {
    chT = (chT + (reduce ? 0 : 0.0045)) % 1.25;
    const t = Math.min(1, chT), x = 40 + t * 920;
    let s = "";
    s += `<circle cx="${x}" cy="${lanes[0].y}" r="13" fill="${Q}" opacity="0.25"/><circle cx="${x}" cy="${lanes[0].y}" r="8" fill="${Q}"/>`;
    const y2 = lanes[1].y, mx = lanes[1].measure;
    if (x < mx) {
      s += `<circle cx="${x}" cy="${y2}" r="13" fill="${Q}" opacity="0.25"/><circle cx="${x}" cy="${y2}" r="8" fill="${Q}"/>`;
    } else {
      const d = (x - mx);
      shards.forEach((sh) => {
        if (sh.keep) return;
        const r = d * 0.35 * sh.sp, op = Math.max(0, 1 - d / 160);
        s += `<circle cx="${mx + Math.cos(sh.a) * r + d * 0.3}" cy="${y2 + Math.sin(sh.a) * r}" r="2.6" fill="${Q}" opacity="${op}"/>`;
      });
      s += `<circle cx="${x}" cy="${y2}" r="5" fill="#9aa1b0"/>`;
    }
    if (chT > 1) {
      s += `<text x="960" y="${lanes[0].y - 34}" fill="${Q}" font-size="13" font-weight="700" text-anchor="end">full information arrives</text>`;
      s += `<text x="960" y="${y2 - 34}" fill="#9aa1b0" font-size="13" font-weight="700" text-anchor="end">part of it was lost</text>`;
    }
    orbsG.innerHTML = s;
    requestAnimationFrame(chainLoop);
  })();
  whenVisible($("duel"), () => document.querySelectorAll("#duel .tr i").forEach((el) => {
    el.style.width = (100 * (+el.dataset.w - 0.5) / 0.5) + "%";
  }));

  window.addEventListener("resize", () => { drawQ(); if (doc) { doc.w = 0; drawDoc(); } drawScatter(); });
})();
