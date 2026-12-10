/* Model lab: circuits built from the same settings as the project code (v3/qmc3), with the real test results. */
(function () {
  "use strict";
  const D = window.QMC, L = window.QMC_LAB;
  const $ = (id) => document.getElementById(id);
  const Q = "#f47230", C = "#4a93ec", AQ = "#1fc59c", TEXT2 = "#a3a9b7", TEXT3 = "#6f7686";
  const KIND = {
    enc: { fill: "rgba(31,197,156,0.14)", stroke: AQ },
    train: { fill: "rgba(244,114,48,0.16)", stroke: Q },
    fixed: { fill: "#1d2230", stroke: "#8a93a6" },
    cls: { fill: "rgba(74,147,236,0.14)", stroke: C },
    meas: { fill: "#1b1f2a", stroke: "#cfd3dc" },
  };
  const tip = $("tip");
  const showTip = (e, html) => { tip.innerHTML = html; tip.style.opacity = 1; tip.style.left = (e.clientX + 14) + "px"; tip.style.top = (e.clientY + 14) + "px"; };
  const hideTip = () => (tip.style.opacity = 0);
  const model = (ds, id) => D[ds].models.find((m) => m.id === id);
  const rank = (ds, id) => D[ds].models.slice().sort((a, b) => b.auc - a.auc).findIndex((m) => m.id === id) + 1;
  const DSN = { wdbc: "breast cancer", pima: "diabetes" };
  const nIn = (ds) => (ds === "wdbc" ? 6 : 8);

  /* ---------------- circuit engine ---------------- */
  class Circ {
    constructor(labels) { this.labels = labels; this.ops = []; this.groups = []; this.open = []; this.bars = new Set(); }
    add(op) { this.ops.push(op); return this; }
    g(q, label, kind, tip, sub) { return this.add({ t: "g", w: [q], label, sub, kind, tip }); }
    cx(c, x, tip) { return this.add({ t: "cx", w: [c, x], tip: tip || "CNOT: links two qubits. If the top qubit is 1, it flips the other one. This creates entanglement." }); }
    zz(a, b, sub) { return this.add({ t: "zz", w: [a, b], sub, kind: "enc", tip: `Pair term: turns by the product ${sub} of two patient numbers (CNOT, RZ, CNOT). This is how IQP encoding sees how two numbers work together.` }); }
    box(q0, q1, label, kind, tip, sub, cols = 2) { return this.add({ t: "box", w: [q0, q1], label, sub, kind, tip, cols }); }
    m(q, label, tip) { return this.add({ t: "m", w: [q], label, tip: tip || "Measurement: reads the qubit and gives a normal number." }); }
    cswap(c, a, b) { return this.add({ t: "cswap", w: [c, a, b], tip: "Controlled SWAP: swaps two qubits only when the top (ancilla) qubit is 1. Part of the SWAP test, which compares two quantum states." }); }
    gs(label) { this.open.push({ label, from: this.ops.length }); return this; }
    ge() { const g = this.open.pop(); g.to = this.ops.length - 1; this.groups.push(g); this.bars.add(this.ops.length); return this; }
    layout() {
      const next = this.labels.map(() => 0);
      let maxc = 0;
      this.ops.forEach((o, idx) => {
        if (this.bars.has(idx)) { const b = Math.max(...next); next.fill(b); }
        const lo = Math.min(...o.w), hi = Math.max(...o.w), span = [];
        for (let i = lo; i <= hi; i++) span.push(i);
        const c = Math.max(...span.map((i) => next[i])), cols = o.cols || 1;
        o.col = c; o.lo = lo; o.hi = hi;
        span.forEach((i) => (next[i] = c + cols));
        maxc = Math.max(maxc, c + cols);
      });
      this.ncol = maxc;
    }
    render(svg) {
      this.layout();
      const CW = 46, X0 = 92, Y0 = 44, RH = 38;
      const xc = (c) => X0 + c * CW + CW / 2, yw = (i) => Y0 + i * RH;
      const W = X0 + this.ncol * CW + 30, H = Y0 + (this.labels.length - 1) * RH + 40;
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      svg.style.width = Math.max(W, 300) + "px";
      svg.style.maxWidth = "none";
      let s = "";
      this.groups.forEach((g) => {
        const os = this.ops.slice(g.from, g.to + 1);
        if (!os.length) return;
        const c0 = Math.min(...os.map((o) => o.col)), c1 = Math.max(...os.map((o) => o.col + (o.cols || 1)));
        const q0 = Math.min(...os.map((o) => o.lo)), q1 = Math.max(...os.map((o) => o.hi));
        s += `<rect x="${X0 + c0 * CW + 2}" y="${yw(q0) - 24}" width="${(c1 - c0) * CW - 4}" height="${yw(q1) - yw(q0) + 48}" rx="8" fill="rgba(255,255,255,0.025)" stroke="rgba(255,255,255,0.12)" stroke-dasharray="3 3"/>`;
        s += `<text x="${X0 + c0 * CW + 8}" y="${yw(q0) - 29}" fill="${TEXT3}" font-size="11">${g.label}</text>`;
      });
      this.labels.forEach((l, i) => {
        const lab = typeof l === "string" ? { t: l } : l;
        const end = lab.end != null ? X0 + lab.end * CW : W - 20;
        s += `<line x1="${X0 - 6}" x2="${end}" y1="${yw(i)}" y2="${yw(i)}" stroke="${lab.col || "#4a5266"}" stroke-width="${lab.col ? 2 : 1.4}"/>`;
        s += `<text x="${X0 - 12}" y="${yw(i) + 4}" fill="${lab.col || TEXT2}" font-size="11.5" text-anchor="end">${lab.t}</text>`;
      });
      this.ops.forEach((o, k) => {
        const x = xc(o.col), st = KIND[o.kind] || KIND.fixed;
        let e = "";
        if (o.t === "g") {
          const y = yw(o.w[0]);
          e += `<rect x="${x - 19}" y="${y - 15}" width="38" height="30" rx="6" fill="${st.fill}" stroke="${st.stroke}" stroke-width="1.3"/>`;
          e += `<text x="${x}" y="${o.sub ? y - 1 : y + 4}" fill="#eef0f4" font-size="11" font-weight="600" text-anchor="middle">${o.label}</text>`;
          if (o.sub) e += `<text x="${x}" y="${y + 10}" fill="${st.stroke}" font-size="9.5" text-anchor="middle">${o.sub}</text>`;
        } else if (o.t === "cx") {
          const [c, t] = o.w.map(yw);
          e += `<line x1="${x}" x2="${x}" y1="${c}" y2="${t}" stroke="#ffd2b8" stroke-width="1.4"/><circle cx="${x}" cy="${c}" r="4" fill="#ffd2b8"/>`;
          e += `<circle cx="${x}" cy="${t}" r="8" fill="#0b0d12" stroke="#ffd2b8" stroke-width="1.4"/><line x1="${x - 8}" x2="${x + 8}" y1="${t}" y2="${t}" stroke="#ffd2b8" stroke-width="1.4"/><line x1="${x}" x2="${x}" y1="${t - 8}" y2="${t + 8}" stroke="#ffd2b8" stroke-width="1.4"/>`;
        } else if (o.t === "zz") {
          const [a, b] = o.w.map(yw);
          e += `<line x1="${x}" x2="${x}" y1="${a}" y2="${b}" stroke="${AQ}" stroke-width="2"/>`;
          [a, b].forEach((y) => (e += `<rect x="${x - 7}" y="${y - 7}" width="14" height="14" rx="3" fill="${AQ}"/>`));
          e += `<rect x="${x - 21}" y="${(a + b) / 2 - 9}" width="42" height="18" rx="4" fill="#0b0d12" stroke="${AQ}"/><text x="${x}" y="${(a + b) / 2 + 4}" fill="#eef0f4" font-size="9.5" text-anchor="middle">${o.sub}</text>`;
        } else if (o.t === "box") {
          const y0 = yw(o.lo) - 16, y1 = yw(o.hi) + 16, w = (o.cols || 2) * CW - 8, x0 = X0 + o.col * CW + 4;
          e += `<rect x="${x0}" y="${y0}" width="${w}" height="${y1 - y0}" rx="8" fill="${st.fill}" stroke="${st.stroke}" stroke-width="1.4"/>`;
          const my = (y0 + y1) / 2;
          e += `<text x="${x0 + w / 2}" y="${o.sub ? my - 2 : my + 4}" fill="#eef0f4" font-size="12" font-weight="650" text-anchor="middle">${o.label}</text>`;
          if (o.sub) e += `<text x="${x0 + w / 2}" y="${my + 13}" fill="${st.stroke}" font-size="10" text-anchor="middle">${o.sub}</text>`;
        } else if (o.t === "m") {
          const y = yw(o.w[0]);
          e += `<rect x="${x - 17}" y="${y - 14}" width="34" height="28" rx="6" fill="#1b1f2a" stroke="#cfd3dc" stroke-width="1.2"/>`;
          e += `<path d="M${x - 10} ${y + 7} A10 10 0 0 1 ${x + 10} ${y + 7}" fill="none" stroke="#eef0f4" stroke-width="1.3"/><line x1="${x}" y1="${y + 7}" x2="${x + 7}" y2="${y - 6}" stroke="#eef0f4" stroke-width="1.3"/>`;
          if (o.label) e += `<text x="${x}" y="${y + 26}" fill="${TEXT3}" font-size="9.5" text-anchor="middle">${o.label}</text>`;
        } else if (o.t === "cswap") {
          const [c, a, b] = o.w.map(yw);
          e += `<line x1="${x}" x2="${x}" y1="${Math.min(c, a, b)}" y2="${Math.max(c, a, b)}" stroke="#ffd2b8" stroke-width="1.4"/><circle cx="${x}" cy="${c}" r="4" fill="#ffd2b8"/>`;
          [a, b].forEach((y) => (e += `<path d="M${x - 6} ${y - 6} L${x + 6} ${y + 6} M${x + 6} ${y - 6} L${x - 6} ${y + 6}" stroke="#ffd2b8" stroke-width="1.6"/>`));
        }
        s += `<g class="op" data-k="${k}" data-col="${o.col}">${e}<rect x="${X0 + o.col * CW}" y="${yw(o.lo) - 18}" width="${(o.cols || 1) * CW}" height="${yw(o.hi) - yw(o.lo) + 36}" fill="transparent"/></g>`;
      });
      s += `<line id="sweep" x1="0" x2="0" y1="${Y0 - 30}" y2="${H - 10}" stroke="${Q}" stroke-width="2" opacity="0"/>`;
      svg.innerHTML = s;
      svg.querySelectorAll(".op").forEach((g) => {
        const o = this.ops[+g.dataset.k];
        if (!o.tip) return;
        g.style.cursor = "help";
        g.addEventListener("pointermove", (e) => showTip(e, o.tip));
        g.addEventListener("pointerleave", hideTip);
      });
      this.geo = { X0, CW, W };
      return this;
    }
  }
  function count(c) {
    const two = c.ops.filter((o) => o.t === "cx" || o.t === "zz" || o.t === "cswap").length;
    const gates = c.ops.filter((o) => o.t !== "box" && o.t !== "m").length;
    return { gates, two };
  }

  /* run animation: a sweep line moves through the circuit and lights up the gates it passes */
  let runAnim = null;
  function run(circ, svg) {
    if (runAnim) cancelAnimationFrame(runAnim);
    const ops = [...svg.querySelectorAll(".op")], sw = svg.querySelector("#sweep");
    const { X0, CW } = circ.geo, total = circ.ncol, dur = 500 + total * 110, t0 = performance.now();
    ops.forEach((o) => (o.style.opacity = 0.25));
    sw.setAttribute("opacity", 0.9);
    (function step(t) {
      const k = Math.min(1, (t - t0) / dur), col = k * total, x = X0 + col * CW;
      sw.setAttribute("x1", x); sw.setAttribute("x2", x);
      ops.forEach((o) => { const c = +o.dataset.col; o.style.opacity = c < col ? 1 : 0.25; o.style.filter = Math.abs(c + 0.5 - col) < 0.7 ? `drop-shadow(0 0 6px ${Q})` : "none"; });
      if (k < 1) runAnim = requestAnimationFrame(step);
      else { sw.setAttribute("opacity", 0); ops.forEach((o) => { o.style.opacity = 1; o.style.filter = "none"; }); }
    })(t0);
  }

  /* ---------------- building blocks, as in qmc3/qbase.py and qmc3/circuits.py ---------------- */
  const qlab = (n) => Array.from({ length: n }, (_, i) => `q${i + 1}`);
  function encode(c, wires, d) {
    const n = wires.length;
    wires.forEach((w, i) => {
      if (d <= n) { if (i < d) c.g(w, "RY", "enc", `Angle encoding: patient number x${i + 1} becomes a turn of this qubit.`, `x${i + 1}`); }
      else {
        if (2 * i < d) c.g(w, "RY", "enc", `Patient number x${2 * i + 1} tilts this qubit (RY).`, `x${2 * i + 1}`);
        if (2 * i + 1 < d) c.g(w, "RZ", "enc", `Patient number x${2 * i + 2} spins this qubit (RZ). Two numbers per qubit.`, `x${2 * i + 2}`);
      }
    });
  }
  const angleIdx = (i, n, d) => { const j = d <= n ? i : 2 * i; return j < d ? j : null; };
  const ring = (n) => (n < 2 ? [] : n === 2 ? [[0, 1]] : [...Array.from({ length: n - 1 }, (_, i) => [i, i + 1]), [n - 1, 0]]);
  function iqp(c, wires, d, reps = 1) {
    const n = wires.length;
    for (let r = 0; r < reps; r++) {
      wires.forEach((w) => c.g(w, "H", "fixed", "Hadamard: puts the qubit into an equal mix of 0 and 1 before the turns."));
      encode(c, wires, d);
      ring(n).forEach(([a, b]) => {
        const ia = angleIdx(a, n, d), ib = angleIdx(b, n, d);
        if (ia != null && ib != null) c.zz(wires[a], wires[b], `x${ia + 1}·x${ib + 1}`);
      });
    }
  }
  function layer(c, wires, links, tipExtra = "") {
    wires.forEach((w) => c.g(w, "Rot", "train", `Trainable turn: 3 learned angles (RX, RY, RZ). ${tipExtra}`));
    if (links) ring(wires.length).forEach(([a, b]) => c.cx(wires[a], wires[b]));
  }

  /* ---------------- tab: classifier ---------------- */
  const S = { tab: "vqc", ds: "wdbc", kind: "corr", links: "ring", ae: null, kernel: "iqp", scale: 1.0, chain: "2_qsae_vqc_joint" };
  const VQC_TXT = {
    basic: "Basic: encode the patient once, then 3 trainable layers, then read one number per qubit (Z).",
    reup: "Re-upload: encode the patient again before every trainable layer. The circuit can then make more complex shapes with the same number of learned angles.",
    corr: "Correlation: IQP encoding also adds pair terms (products of two patient numbers), and we read the qubits alone (Z) and in pairs (ZZ).",
  };
  function buildVQC() {
    const d = nIn(S.ds), n = 4, W = [0, 1, 2, 3], links = S.links === "ring", ro = S.kind === "basic" ? "z" : "z+zz";
    const c = new Circ(qlab(n));
    if (S.kind === "reup") {
      for (let l = 0; l < 3; l++) { c.gs(`encode ${l + 1}`); encode(c, W, d); c.ge(); c.gs(`trainable layer ${l + 1}`); layer(c, W, links); c.ge(); }
    } else {
      c.gs(S.kind === "corr" ? "IQP encoding" : "angle encoding");
      S.kind === "corr" ? iqp(c, W, d, 1) : encode(c, W, d);
      c.ge();
      for (let l = 0; l < 3; l++) { c.gs(`trainable layer ${l + 1}`); layer(c, W, links); c.ge(); }
    }
    c.gs("read");
    W.forEach((w) => c.m(w, ro === "z" ? "Z" : "Z, ZZ", ro === "z" ? "Reads ⟨Z⟩ of this qubit: one number between -1 and 1." : "Reads ⟨Z⟩ of this qubit and ⟨ZZ⟩ of this qubit with its neighbour: how the two agree."));
    c.ge();
    const nro = ro === "z" ? 4 : 8;
    c.box(0, 3, "formula", "cls", `Classical linear head: ${nro} weights + 1 bias turn the ${nro} measured numbers into one score.`, `${nro}+1 weights`, 2);
    const id = `vqc_${S.kind}_${S.links}_${ro}`, m = model(S.ds, id);
    return {
      circ: c,
      info: `<p>${VQC_TXT[S.kind]}</p><p>${links ? "Links on: CNOT gates connect neighbour qubits in a ring after every layer." : "Links off: no CNOT gates in the trainable layers. The IQP pair terms still connect qubits in the correlation design."}</p>
        <p>${d} patient numbers on 4 qubits (${S.ds === "wdbc" ? "6 PCA numbers: qubit 4 gets none" : "8 numbers: two per qubit"}).</p>`,
      stats: [["ROC-AUC on test", m.auc.toFixed(4)], [`rank of ${D[S.ds].models.length}`, rank(S.ds, id)], ["learned numbers", `${m.params} = 36 angles + ${nro + 1}`],
        ["gates / two-qubit", `${count(c).gates} / ${count(c).two}`]],
      controls: [["kind", "Design", [["basic", "Basic"], ["reup", "Re-upload"], ["corr", "Correlation"]]], ["links", "Links in layers", [["ring", "On"], ["none", "Off"]]]],
    };
  }

  /* ---------------- tab: autoencoder ---------------- */
  const LOSS = { unsup: "fidelity only", sup: "+ labels", supsep: "+ labels + keep groups apart" };
  const LOSS_TXT = {
    unsup: "Goal: only make the 2 trash qubits read 0 (high trash fidelity). Labels are not used.",
    sup: "Goal: trash close to 0, and a small probe must tell sick from healthy using only the kept qubits.",
    supsep: "Goal: as '+ labels', and also push the average sick state and the average healthy state apart.",
  };
  function aeSel() { if (!S.ae) S.ae = { ...L[S.ds].qsae }; return S.ae; }
  function buildAE() {
    const a = aeSel(), d = nIn(S.ds), k = a.k, W = [0, 1, 2, 3];
    const labels = W.map((i) => (i < k ? { t: `q${i + 1} kept`, col: Q } : { t: `q${i + 1} trash` }));
    const c = new Circ(labels);
    c.gs(a.enc === "iqp" ? "IQP encoding" : "angle encoding"); a.enc === "iqp" ? iqp(c, W, d, 1) : encode(c, W, d); c.ge();
    c.gs(`compressor U: ${a.layers} trainable layers`);
    for (let l = 0; l < a.layers; l++) layer(c, W, true, "Part of the compressor.");
    c.ge();
    c.gs("check (training only)");
    W.slice(k).forEach((w) => c.m(w, "trash", "Training check only: how close the trash qubits are to 0 (trash fidelity). In the model these qubits are simply not used."));
    c.ge();
    c.box(0, k - 1, "next block", "train", `The ${k} kept qubits go on, still quantum, to the next block.`, `${k} qubits`, 2);
    const p = L[S.ds].p2.find((x) => x.enc === a.enc && x.layers === a.layers && x.loss === a.loss && x.k === a.k);
    const sel = L[S.ds].qsae, isSel = sel.enc === a.enc && sel.layers === a.layers && sel.loss === a.loss && sel.k === a.k;
    return {
      circ: c,
      info: `<p>${LOSS_TXT[a.loss]}</p><p>4 qubits in, ${k} kept. We ran 12 settings, each on 5 development splits: first the training goal and kept qubits with 3 angle layers, then deeper and IQP versions only for the goals with labels, because "fidelity only" lost. Grayed-out buttons are settings we did not run together with the ones selected, so they cannot be picked. Click a dot in the chart to load any setting.</p>
        ${isSel ? `<p style="color:var(--q)">This is the setting chosen for the final tests on ${DSN[S.ds]}.</p>` : ""}`,
      stats: p ? [["trash fidelity", p.fid.toFixed(3)], ["useful information (probe ROC-AUC)", p.probe.toFixed(3)], ["learned angles", a.layers * 12],
        ["chosen for final tests", isSel ? "yes" : "no"]] : [["result", "this combination was not tested"]],
      controls: [["ae.enc", "Encoding", [["angle", "Angle"], ["iqp", "IQP"]]], ["ae.layers", "Layers", [[3, "3"], [5, "5"]]],
        ["ae.k", "Kept qubits", [[2, "2"], [3, "3"]]], ["ae.loss", "Training goal", [["unsup", "Fidelity only"], ["sup", "+ labels"], ["supsep", "+ keep apart"]]]],
      extra: aeScatter,
    };
  }
  function aeScatter(box) {
    const pts = L[S.ds].p2, a = aeSel(), Wd = 560, Hd = 300, l = 56, r = 20, t = 16, b = 44;
    const xs = pts.map((p) => p.fid), ys = pts.map((p) => p.probe);
    const x0 = Math.min(...xs) - 0.01, x1 = Math.max(...xs) + 0.01, y0 = Math.min(...ys) - 0.02, y1 = Math.min(1, Math.max(...ys) + 0.02);
    const X = (v) => l + (v - x0) / (x1 - x0) * (Wd - l - r), Y = (v) => t + (1 - (v - y0) / (y1 - y0)) * (Hd - t - b);
    const col = { unsup: "#8a93a6", sup: AQ, supsep: Q };
    let s = `<svg viewBox="0 0 ${Wd} ${Hd}" class="lab-chart">`;
    for (let i = 0; i <= 4; i++) {
      const vy = y0 + (y1 - y0) * i / 4, vx = x0 + (x1 - x0) * i / 4;
      s += `<line x1="${l}" x2="${Wd - r}" y1="${Y(vy)}" y2="${Y(vy)}" stroke="#232838"/><text x="${l - 6}" y="${Y(vy) + 4}" fill="${TEXT3}" font-size="11" text-anchor="end">${vy.toFixed(2)}</text>`;
      s += `<text x="${X(vx)}" y="${Hd - b + 16}" fill="${TEXT3}" font-size="11" text-anchor="middle">${vx.toFixed(3)}</text>`;
    }
    s += `<text x="${(l + Wd - r) / 2}" y="${Hd - 6}" fill="${TEXT2}" font-size="12" text-anchor="middle">trash fidelity (how well it compresses) →</text>`;
    s += `<text transform="translate(14 ${(t + Hd - b) / 2}) rotate(-90)" fill="${TEXT2}" font-size="12" text-anchor="middle">useful information →</text>`;
    pts.forEach((p, i) => {
      const on = p.enc === a.enc && p.layers === a.layers && p.loss === a.loss && p.k === a.k;
      s += `<circle class="aep" data-i="${i}" cx="${X(p.fid)}" cy="${Y(p.probe)}" r="${on ? 11 : 7}" fill="${col[p.loss]}" stroke="${on ? "#fff" : "#171b25"}" stroke-width="${on ? 2.5 : 2}" style="cursor:pointer"/>`;
    });
    s += `</svg><div class="legend" style="margin-top:6px"><span><i style="background:#8a93a6"></i>fidelity only</span><span><i style="background:${AQ}"></i>+ labels</span><span><i style="background:${Q}"></i>+ keep groups apart</span></div>
      <p class="hint">Look for gray dots far right but low: the circuit compresses very well and still forgets who is sick. That is why we added the labels.</p>`;
    box.innerHTML = s;
    box.querySelectorAll(".aep").forEach((el) => {
      const p = pts[+el.dataset.i];
      el.addEventListener("pointermove", (e) => showTip(e, `<b>${p.enc}, ${p.layers} layers, ${p.k} kept, ${LOSS[p.loss]}</b>trash fidelity ${p.fid.toFixed(3)}<br>useful information ${p.probe.toFixed(3)}<br>click to load`));
      el.addEventListener("pointerleave", hideTip);
      el.addEventListener("click", () => { S.ae = { enc: p.enc, layers: p.layers, loss: p.loss, k: p.k }; hideTip(); draw(); });
    });
  }

  /* ---------------- tab: kernel ---------------- */
  const KN = {
    rbf: { id: "rbf|input", name: "Classical RBF", txt: "No circuit. Similarity = e^(−γ·distance²) between the two lists of numbers. This is the classical reference." },
    iqp: { id: "iqp|input", name: "Quantum IQP (fidelity)", txt: "Load patient A with the IQP circuit, then run the circuit of patient B backwards. The chance that all qubits read 0 is the overlap of the two quantum states: the similarity." },
    projected: { id: "projected|input", name: "Projected", txt: "Load the patient with the IQP circuit, then measure every qubit in 3 directions (X, Y, Z). This gives 12 numbers per patient; a classical RBF compares those numbers." },
    trainable: { id: "trainable|input", name: "Trainable", txt: "Trainable layers W(θ) sit before every encoding. They are trained so that the similarity table agrees with the labels (kernel-target alignment): sick patients similar to sick, healthy to healthy." },
  };
  function buildKernel() {
    const d = nIn(S.ds), W = [0, 1, 2, 3], kn = KN[S.kernel], m = model(S.ds, kn.id);
    const c = new Circ(qlab(4));
    if (S.kernel === "rbf") {
      c.box(0, 3, "distance between A and B", "cls", "Straight-line distance between the two patients' numbers.", "", 4);
      c.box(0, 3, "e^(−γ·d²)", "cls", "Turns the distance into a similarity between 0 and 1.", "similarity", 3);
    } else if (S.kernel === "trainable") {
      for (let r = 0; r < 2; r++) {
        c.gs(`repeat ${r + 1}`);
        c.box(0, 3, "W(θ)", "train", "Trainable layer, trained to make the similarity table match the labels.", "trainable", 2);
        encode(c, W, d);
        c.ge();
      }
      c.box(0, 3, "same for B", "fixed", "The same circuit for patient B, run backwards.", "backwards", 3);
      W.forEach((w) => c.m(w, "0?", "Chance that all qubits read 0 = similarity of A and B."));
    } else {
      c.gs("load patient A (IQP)"); iqp(c, W, d, 1); c.ge();
      if (S.kernel === "iqp") {
        c.box(0, 3, "IQP(B)†", "enc", "The IQP circuit of patient B, run backwards. If A and B are the same, the qubits return to 0000.", "backwards", 2);
        W.forEach((w) => c.m(w, "0?", "Chance that all qubits read 0 = |⟨B|A⟩|², the similarity."));
      } else {
        W.forEach((w) => c.m(w, "X,Y,Z", "Measure this qubit in 3 directions: its arrow (Bloch vector)."));
        c.box(0, 3, "RBF on arrows", "cls", "Classical RBF between the 12 arrow numbers of patient A and patient B.", "12 numbers", 3);
      }
    }
    c.box(0, 3, "SVM", "cls", "A classical support vector machine uses the full similarity table to separate sick from healthy.", "", 2);
    const best = L[S.ds].best_quantum_kernel === kn.id;
    return {
      circ: c,
      info: `<p>${kn.txt}</p><p>We do this for every pair of patients and get a similarity table. The SVM then draws the border between sick and healthy.</p>${best ? `<p style="color:var(--q)">Best quantum kernel on validation for ${DSN[S.ds]}: used in the final comparison.</p>` : ""}`,
      stats: [["ROC-AUC on test", m.auc.toFixed(4)], [`rank of ${D[S.ds].models.length}`, rank(S.ds, kn.id)], ["vs classical RBF kernel", (m.auc - model(S.ds, "rbf|input").auc >= 0 ? "+" : "") + (m.auc - model(S.ds, "rbf|input").auc).toFixed(4)], ["type", S.kernel === "rbf" ? "classical" : "quantum"]],
      controls: [["kernel", "Kernel", [["rbf", "Classical RBF"], ["iqp", "IQP"], ["projected", "Projected"], ["trainable", "Trainable"]]]],
      extra: kernelDemo,
    };
  }
  // tiny 4-qubit state-vector simulator for the similarity demo
  function sim(x, scale, reps) {
    const n = 4, N = 16, re = new Float64Array(N), im = new Float64Array(N);
    re[0] = 1;
    const bit = (q) => 1 << (n - 1 - q);
    const H = (q) => { const m = bit(q), s = Math.SQRT1_2; for (let i = 0; i < N; i++) if (!(i & m)) { const j = i | m, ar = re[i], ai = im[i], br = re[j], bi = im[j]; re[i] = s * (ar + br); im[i] = s * (ai + bi); re[j] = s * (ar - br); im[j] = s * (ai - bi); } };
    const RY = (q, t) => { const m = bit(q), c = Math.cos(t / 2), s = Math.sin(t / 2); for (let i = 0; i < N; i++) if (!(i & m)) { const j = i | m, ar = re[i], ai = im[i], br = re[j], bi = im[j]; re[i] = c * ar - s * br; im[i] = c * ai - s * bi; re[j] = s * ar + c * br; im[j] = s * ai + c * bi; } };
    const RZ = (q, t) => { const m = bit(q), c = Math.cos(t / 2), s = Math.sin(t / 2); for (let i = 0; i < N; i++) { const sg = i & m ? 1 : -1, r = re[i], ii = im[i]; re[i] = c * r - sg * s * ii; im[i] = c * ii + sg * s * r; } };
    const CX = (a, b) => { const ma = bit(a), mb = bit(b); for (let i = 0; i < N; i++) if ((i & ma) && !(i & mb)) { const j = i | mb; [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } };
    const th = x.map((v) => v * scale);
    for (let r = 0; r < reps; r++) {
      for (let q = 0; q < n; q++) H(q);
      for (let q = 0; q < n; q++) RY(q, th[q]);
      ring(n).forEach(([a, b]) => { CX(a, b); RZ(b, th[a] * th[b]); CX(a, b); });
    }
    return { re, im };
  }
  function bloch(st) {
    const out = [];
    for (let q = 0; q < 4; q++) {
      const m = 1 << (3 - q);
      let z = 0, xr = 0, xi = 0;
      for (let i = 0; i < 16; i++) {
        const p = st.re[i] ** 2 + st.im[i] ** 2;
        z += i & m ? -p : p;
        if (!(i & m)) { const j = i | m; xr += st.re[i] * st.re[j] + st.im[i] * st.im[j]; xi += st.im[i] * st.re[j] - st.re[i] * st.im[j]; }
      }
      out.push(2 * xr, 2 * xi, z);
    }
    return out;
  }
  let toy = null;
  function toyData() {
    if (toy) return toy;
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
    toy = [];
    [0, 1].forEach((y) => { for (let i = 0; i < 12; i++) toy.push({ y, x: [0, 1, 2, 3].map((k) => (y ? 0.7 : -0.7) * (k % 2 ? 0.6 : 1) + 0.55 * gauss()) }); });
    return toy;
  }
  function gram(kind, scale) {
    const P = toyData(), n = P.length, K = [];
    if (kind === "rbf") {
      const g = scale * scale / 4;
      for (let i = 0; i < n; i++) K.push(P.map((q) => Math.exp(-g * P[i].x.reduce((s, v, k) => s + (v - q.x[k]) ** 2, 0))));
      return K;
    }
    const S = P.map((p) => sim(p.x, scale, 2));
    if (kind === "projected") {
      const B = S.map(bloch);
      for (let i = 0; i < n; i++) K.push(B.map((b) => Math.exp(-0.5 * b.reduce((s, v, k) => s + (v - B[i][k]) ** 2, 0))));
      return K;
    }
    for (let i = 0; i < n; i++) K.push(S.map((s) => { let r = 0, ii = 0; for (let k = 0; k < 16; k++) { r += S[i].re[k] * s.re[k] + S[i].im[k] * s.im[k]; ii += S[i].re[k] * s.im[k] - S[i].im[k] * s.re[k]; } return r * r + ii * ii; }));
    return K;
  }
  function alignment(K) {
    const P = toyData(), n = K.length, y = P.map((p) => (p.y ? 1 : -1));
    const rm = K.map((r) => r.reduce((a, b) => a + b, 0) / n), m = rm.reduce((a, b) => a + b, 0) / n;
    let num = 0, kk = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const c = K[i][j] - rm[i] - rm[j] + m; num += c * y[i] * y[j]; kk += c * c; }
    return num / (Math.sqrt(kk) * n);
  }
  function kernelDemo(box) {
    if (S.kernel === "trainable") {
      box.innerHTML = `<p class="hint">The trainable kernel needs training on real patients, so there is no live table for it here. Its real test result is above.</p>`;
      return;
    }
    box.innerHTML = `<div class="kdemo"><canvas id="kheat" width="264" height="264"></canvas><div>
      <h4>Live similarity table</h4>
      <p class="hint" style="margin-top:4px">24 made-up example patients with 4 numbers each: first 12 healthy, then 12 sick. Computed right now in your browser with a small quantum simulator. Bright = similar.</p>
      <label class="slider">Turn size (scale) <b id="kscv">${S.scale.toFixed(1)}</b></label><input type="range" id="ksc" min="0.2" max="2.4" step="0.1" value="${S.scale}">
      <div class="kalign">Agreement with the groups (alignment): <b id="kal"></b></div>
      <p class="hint">Good table = two bright squares (healthy with healthy, sick with sick) and dark corners. Small turns make every quantum kernel look like the RBF kernel.</p></div></div>`;
    const paint = () => {
      const cv = $("kheat"); if (!cv) return;
      const K = gram(S.kernel, S.scale), ctx = cv.getContext("2d"), n = K.length, cs = cv.width / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const v = Math.max(0, Math.min(1, K[i][j]));
        ctx.fillStyle = `rgb(${Math.round(23 + v * 221)},${Math.round(27 + v * 87)},${Math.round(37 + v * 11)})`;
        ctx.fillRect(j * cs, i * cs, cs + 0.5, cs + 0.5);
      }
      ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(12 * cs, 0); ctx.lineTo(12 * cs, cv.height); ctx.moveTo(0, 12 * cs); ctx.lineTo(cv.width, 12 * cs); ctx.stroke();
      $("kal").textContent = alignment(K).toFixed(3);
      $("kscv").textContent = S.scale.toFixed(1);
    };
    $("ksc").addEventListener("input", (e) => { S.scale = +e.target.value; paint(); });
    paint();
  }

  /* ---------------- tab: chains, as in qmc3/coherent.py and qmc3/phases.py ---------------- */
  const CH = {
    "1_enc_vqc": { n: "Encode > VQC", comp: false, txt: "No compression: the classifier works on all 4 qubits. The simplest quantum chain." },
    "2_qsae_vqc_joint": { n: "Compress > VQC", comp: true, txt: "The autoencoder keeps 2 of 4 qubits and passes them, still quantum, to the classifier. All parts trained together." },
    "2_qsae_vqc_stagewise": { n: "Compress > VQC, step by step", comp: true, stage: true, txt: "Same circuit, but trained in two steps: first the compressor alone, then it is frozen and the classifier is trained." },
    "2_qsae_vqc_joint_dephased": { n: "Compress > VQC, phase removed", comp: true, dephase: true, txt: "Copy gates (CNOT into fresh qubits) destroy the phase of the kept qubits on purpose, as if they were measured. Tests if the phase is useful (H6)." },
    "3_enc_swap_vqc": { n: "Encode > SWAP > VQC", comp: false, swap: "trainable", txt: "A SWAP test compares the patient with a learned 'reference' state. The ancilla qubit keeps the result, without measuring it." },
    "4_qsae_swap_vqc_joint": { n: "Compress > SWAP > VQC", comp: true, swap: "trainable", txt: "Compress, then compare the 2 kept qubits with a learned reference state, then classify." },
    "4_qsae_swap_vqc_stagewise": { n: "Compress > SWAP > VQC, step by step", comp: true, swap: "trainable", stage: true, txt: "As Compress > SWAP > VQC, trained in two steps." },
    "4_qsae_swap_vqc_joint_dephased": { n: "Compress > SWAP > VQC, phase removed", comp: true, swap: "trainable", dephase: true, txt: "As Compress > SWAP > VQC, with the phase destroyed before and after the SWAP test (H6b)." },
    "4_ref_fixed_sample": { n: "SWAP with one real patient", comp: true, swap: "fixed", txt: "The reference is one real training patient, encoded and compressed by the same circuit." },
    "4_ref_class_medoid": { n: "SWAP with a typical patient", comp: true, swap: "medoid", txt: "The reference is the most typical training patient (medoid), encoded and compressed by the same circuit." },
    "7_resource_matched_no_swap": { n: "Same size, no SWAP", comp: true, aux: true, txt: "Fair control for SWAP: the same extra qubits and the same number of learned angles, but no SWAP test (H7)." },
    "6_qsae_measured_vqc": { n: "Compress > MEASURE > VQC", measured: true, txt: "Measure the 2 kept qubits in 3 directions (6 normal numbers), scale them, and put them into a new correlation VQC. The quantum state is broken in the middle." },
    "5_hybrid_qae_measured_kernel_vqc": { n: "Two measurements (hybrid)", hybrid: true, txt: "Three separate circuits: a hybrid autoencoder (measured: 4 numbers), then a quantum kernel against 4 typical patients (measured: 4 numbers), then a correlation VQC." },
  };
  function buildChain() {
    const cfg = CH[S.chain], d = nIn(S.ds), sel = L[S.ds].qsae, k = cfg.comp || cfg.measured ? 2 : 4;
    let c;
    if (cfg.measured || cfg.hybrid) {
      c = new Circ([...qlab(4), ...qlab(4).map((t) => ({ t: "new " + t }))]);
      const W = [0, 1, 2, 3], N = [4, 5, 6, 7];
      if (cfg.measured) {
        c.gs("IQP encoding"); iqp(c, W, d, 1); c.ge();
        c.box(0, 3, `U: ${sel.layers} layers`, "train", "The trained compressor (trained alone first).", "compressor", 2);
        c.gs("MEASURE"); [0, 1].forEach((w) => c.m(w, "X,Y,Z", "The kept qubit is measured in 3 directions. Its quantum state is gone; 3 normal numbers are left.")); c.ge();
        c.box(0, 7, "6 numbers", "cls", "6 measured numbers, scaled with the training data.", "scaled", 2);
        c.gs("new correlation VQC"); iqp(c, N, 6, 1); for (let l = 0; l < 3; l++) layer(c, N, true); N.forEach((w) => c.m(w, "Z,ZZ")); c.ge();
      } else {
        c.gs("hybrid autoencoder"); encode(c, W, d); for (let l = 0; l < 3; l++) layer(c, W, true); W.forEach((w) => c.m(w, "Z", "Measurement 1: 4 normal numbers.")); c.ge();
        c.box(0, 7, "kernel vs 4 patients", "enc", "Measurement 2: a quantum kernel compares these 4 numbers with 4 typical patients and gives 4 similarities.", "measured", 3);
        c.gs("correlation VQC"); iqp(c, N, 4, 1); for (let l = 0; l < 3; l++) layer(c, N, true); N.forEach((w) => c.m(w, "Z,ZZ")); c.ge();
      }
    } else {
      const labels = [0, 1, 2, 3].map((i) => (i < k ? { t: `q${i + 1}${cfg.comp ? " kept" : ""}`, col: cfg.comp ? Q : null } : { t: `q${i + 1} trash` }));
      const ref = [], anc = [], dep1 = [], dep2 = [];
      if (cfg.swap || cfg.aux) {
        const m = cfg.swap === "fixed" || cfg.swap === "medoid" ? 4 : k;
        for (let i = 0; i < m; i++) { ref.push(labels.length); labels.push({ t: `ref ${i + 1}` }); }
        anc.push(labels.length); labels.push({ t: "ancilla" });
      }
      if (cfg.dephase) {
        for (let i = 0; i < k; i++) { dep1.push(labels.length); labels.push({ t: `copy ${i + 1}` }); }
        if (cfg.swap) for (let i = 0; i < k + 1; i++) { dep2.push(labels.length); labels.push({ t: `copy ${k + i + 1}` }); }
      }
      c = new Circ(labels);
      const W = [0, 1, 2, 3], lat = W.slice(0, k);
      c.gs("IQP encoding"); iqp(c, W, d, 1); c.ge();
      if (cfg.comp) c.box(0, 3, `U: ${sel.layers} layers`, "train", "The trainable compressor (quantum autoencoder). Keeps 2 qubits, the other 2 become trash and are not used.", "compressor", 2);
      if (cfg.dephase) { c.gs("phase removed"); lat.forEach((q, i) => c.cx(q, dep1[i], "Copy gate: copies the qubit into a fresh qubit. This destroys its phase, like a hidden measurement.")); c.ge(); }
      if (cfg.swap) {
        c.gs("SWAP test");
        if (cfg.swap === "trainable") c.box(ref[0], ref[ref.length - 1], "ref(θ)", "train", "Learned reference state.", "trainable", 2);
        else c.box(ref[0], ref[ref.length - 1], cfg.swap === "fixed" ? "1 patient" : "typical", "enc", "A real training patient, encoded and compressed by the same circuit.", "encode+U", 2);
        c.g(anc[0], "H", "fixed", "Hadamard on the ancilla: starts the SWAP test.");
        lat.forEach((q, i) => c.cswap(anc[0], q, ref[i]));
        c.g(anc[0], "H", "fixed", "Hadamard on the ancilla: ends the SWAP test. The ancilla now holds how similar the patient is to the reference, without being measured.");
        c.ge();
        if (cfg.dephase) { c.gs("phase removed"); [...anc, ...lat].forEach((q, i) => c.cx(q, dep2[i], "Copy gate: destroys the phase.")); c.ge(); }
      }
      const vw = cfg.swap ? [...anc, ...lat] : cfg.aux ? [...lat, ...ref, ...anc] : lat;
      c.gs("VQC: trainable layers");
      const lo = Math.min(...vw), hi = Math.max(...vw);
      c.box(lo, hi, "VQC", "train", `Trainable layers on ${vw.length} qubits${cfg.aux ? " (extra layers so the number of learned angles matches the SWAP chain)" : ""}.`, `${vw.length} qubits`, 2);
      c.ge();
      vw.forEach((w) => c.m(w, "Z,ZZ"));
    }
    c.box(0, 3, "formula", "cls", "Classical linear head: measured numbers → one score.", "score", 2);
    const m = model(S.ds, S.chain), other = S.ds === "wdbc" ? "pima" : "wdbc", mo = model(other, S.chain);
    return {
      circ: c,
      info: `<p>${cfg.txt}</p><p>${cfg.measured || cfg.hybrid ? "Measured in the middle: the information becomes normal numbers between the blocks." : "Measured only at the end: the information stays quantum from the first gate to the last."}${cfg.stage ? " Trained step by step." : ""}</p>`,
      stats: [[`ROC-AUC, ${DSN[S.ds]}`, m.auc.toFixed(4)], [`ROC-AUC, ${DSN[other]}`, mo.auc.toFixed(4)], [`rank of ${D[S.ds].models.length}`, rank(S.ds, S.chain)], ["learned numbers", m.params]],
      controls: [],
      chips: true,
    };
  }

  /* ---------------- UI ---------------- */
  const BUILD = { vqc: buildVQC, ae: buildAE, kernel: buildKernel, chain: buildChain };
  let current = null;
  function getv(path) { return path.startsWith("ae.") ? aeSel()[path.slice(3)] : S[path]; }
  const AEF = ["enc", "layers", "k", "loss"];
  const aeHas = (a) => L[S.ds].p2.some((x) => AEF.every((f) => x[f] === a[f]));
  function setv(path, v) {
    if (!path.startsWith("ae.")) { S[path] = v; return; }
    const a = aeSel(), f = path.slice(3);
    a[f] = v;
    if (aeHas(a)) return;
    // only tested settings exist: keep the clicked value and change as few other settings as possible
    let best = null, bs = -1;
    L[S.ds].p2.filter((x) => x[f] === v).forEach((x) => {
      const sc = AEF.filter((g) => x[g] === a[g]).length * 2 + (x.loss === a.loss ? 1 : 0);
      if (sc > bs) { bs = sc; best = x; }
    });
    if (best) AEF.forEach((g) => (a[g] = best[g]));
  }
  // an option is "direct" if it gives a tested setting without changing anything else
  function direct(path, v) {
    if (path === "kernel") return !!model(S.ds, KN[v].id);
    if (path === "kind") return !!model(S.ds, `vqc_${v}_${S.links}_${v === "basic" ? "z" : "z+zz"}`);
    if (path === "links") return !!model(S.ds, `vqc_${S.kind}_${v}_${S.kind === "basic" ? "z" : "z+zz"}`);
    if (!path.startsWith("ae.")) return true;
    const a = { ...aeSel() }; a[path.slice(3)] = isNaN(+v) ? v : +v; return aeHas(a);
  }
  function draw() {
    const r = BUILD[S.tab]();
    let ctl = "";
    r.controls.forEach(([path, label, opts]) => {
      ctl += `<div class="lab-ctl"><span>${label}</span><div class="seg">${opts.map(([v, t]) => `<button data-path="${path}" data-v="${v}" class="${String(getv(path)) === String(v) ? "on" : direct(path, v) ? "" : "alt"}"${String(getv(path)) === String(v) || direct(path, v) ? "" : ' disabled aria-disabled="true"'}>${t}</button>`).join("")}</div></div>`;
    });
    if (r.chips) {
      ctl += `<div class="chips">${Object.entries(CH).map(([id, c]) => {
        const m = model(S.ds, id), meas = c.measured || c.hybrid;
        return `<button class="chip ${id === S.chain ? "on" : ""} ${meas ? "meas" : ""}" data-chain="${id}">${c.n}<b>${m.auc.toFixed(3)}</b></button>`;
      }).join("")}</div>`;
    }
    $("labControls").innerHTML = ctl;
    $("labControls").querySelectorAll("button[data-path]").forEach((b) => b.addEventListener("click", () => {
      const v = b.dataset.v; setv(b.dataset.path, isNaN(+v) ? v : +v); draw();
    }));
    $("labControls").querySelectorAll("button[data-chain]").forEach((b) => b.addEventListener("click", () => { S.chain = b.dataset.chain; draw(); }));
    current = r.circ.render($("labCirc"));
    $("labInfo").innerHTML = r.info;
    $("labStats").innerHTML = r.stats.map(([k, v]) => `<div class="ls"><span>${k}</span><b>${v}</b></div>`).join("");
    const ex = $("labExtra");
    if (r.extra) { ex.style.display = "block"; r.extra(ex); } else { ex.style.display = "none"; ex.innerHTML = ""; }
  }
  document.querySelectorAll('.seg[data-group="labtab"] button').forEach((b) => b.addEventListener("click", () => { S.tab = b.dataset.v; draw(); }));
  document.querySelectorAll('.seg[data-group="labds"] button').forEach((b) => b.addEventListener("click", () => { S.ds = b.dataset.v; S.ae = null; S.kernel = bestKernel(); draw(); }));
  function bestKernel() { return L[S.ds].best_quantum_kernel.split("|")[0]; }
  S.kernel = bestKernel();
  $("labRun").addEventListener("click", () => current && run(current, $("labCirc")));
  window.QMC_LABUI = { resetAE() { S.ae = null; draw(); } };
  draw();
})();
