/* CC Opus 5.5 — the radar (fig:radar): t of each session's intercept + slope, 1% bars, labels; the sweep of the video. */
class Radar {
  constructor(canvas, data, opt = {}) {
    this.cv = canvas; this.ctx = canvas.getContext("2d"); this.D = data; this.opt = opt;
    this.tail = null; this.hits = []; this.k = data.d.length; this.playing = false; this.done = true; this.hover = -1;
    this.EPOCH = Date.UTC(1960, 0, 1);
    this.lastPaper = data.d[data.d.length - 1];
    this.labels = data.labels.map((l) => Object.assign({}, l, { i: this.indexOf(l.d) }));
    this.pulse = ["Cuban\nMissile\nCrisis", "Test Ban\nTreaty", "Soviet invasion\nof Afghanistan", "9/11", "Sequestration", "Ukraine", "Hamas'\nattack"];
    new ResizeObserver(() => this.layout()).observe(canvas);
    canvas.addEventListener("mousemove", (e) => this.onMove(e));
    canvas.addEventListener("mouseleave", () => { this.hover = -1; this.tip(null); this.draw(); });
    canvas.addEventListener("click", (e) => { const i = this.pick(e); if (i >= 0 && opt.onPick) opt.onPick(this.iso(this.allD()[i]), i < this.D.d.length); });
    this.layout();
  }
  allD() { return this.tail ? this.D.d.concat(this.tail.d) : this.D.d; }
  allT() { return this.tail ? this.D.t.concat(this.tail.t) : this.D.t; }
  allC() { return this.tail ? this.D.c.concat(this.tail.c) : this.D.c; }
  iso(d) { return new Date(this.EPOCH + d * 864e5).toISOString().slice(0, 10); }
  indexOf(d) { let lo = 0, hi = this.D.d.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (this.D.d[m] < d) lo = m + 1; else hi = m; } return lo; }
  setTail(tail) { this.tail = tail && tail.d.length ? tail : null; if (this.done) this.k = this.allD().length; this.layout(); }

  layout() {
    const r = this.cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    if (r.width < 80 || r.height < 60) return;          // not laid out yet; the ResizeObserver calls again
    this.W = r.width; this.Hh = r.height; this.cv.width = Math.round(r.width * dpr); this.cv.height = Math.round(r.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const narrow = this.W < 640;
    this.box = { l: narrow ? 30 : 40, r: this.W - (narrow ? 26 : 34), t: narrow ? 26 : 44, b: this.Hh - 24 };
    const d0 = this.D.d[0], d1 = Math.max(this.tail ? this.tail.d[this.tail.d.length - 1] + 20 : 0, this.lastPaper + 95);
    this.x = (d) => this.box.l + (d - d0) * (this.box.r - this.box.l) / (d1 - d0);
    this.xinv = (px) => d0 + (px - this.box.l) * (d1 - d0) / (this.box.r - this.box.l);
    this.ylo = -11; this.yhi = 12;
    this.y = (t) => this.box.b - (Math.max(this.ylo, Math.min(this.yhi, t)) - this.ylo) * (this.box.b - this.box.t) / (this.yhi - this.ylo);
    this.cols();
    this.draw();
  }
  cols() {   // per-pixel aggregates of the in-band sessions and the mean bar
    const d = this.allD(), t = this.allT(), c = this.allC(), n = Math.ceil(this.box.r - this.box.l) + 2;
    this.cmin = new Float32Array(n).fill(NaN); this.cmax = new Float32Array(n).fill(NaN); this.cbar = new Float32Array(n).fill(NaN);
    this.cend = new Int32Array(n).fill(-1); this.cnt = new Int32Array(n);
    this.colOf = new Int32Array(d.length);
    for (let i = 0; i < d.length; i++) {
      const j = Math.max(0, Math.min(n - 1, Math.round(this.x(d[i]) - this.box.l))); this.colOf[i] = j;
      const v = Math.max(-c[i], Math.min(c[i], t[i]));
      if (isNaN(this.cmin[j]) || v < this.cmin[j]) this.cmin[j] = v;
      if (isNaN(this.cmax[j]) || v > this.cmax[j]) this.cmax[j] = v;
      this.cbar[j] = isNaN(this.cbar[j]) ? c[i] : (this.cbar[j] * this.cnt[j] + c[i]) / (this.cnt[j] + 1);
      this.cnt[j]++; this.cend[j] = i;
    }
    const bf = this.tail ? this.D.b.concat(this.tail.b) : this.D.b;
    this.hits = []; for (let i = 0; i < d.length; i++) if (bf[i]) this.hits.push(i);
  }
  colors() { const v = (k) => H.css(k); return { ink: v("--ink"), sub: v("--sub"), faint: v("--faint"), grid: v("--grid"), trace: v("--trace"), quiet: v("--quiet"), pos: v("--pos"), neg: v("--neg") }; }

  draw() {
    if (!this.box) return;
    const g = this.ctx, C = this.colors(), B = this.box, k = this.k, d = this.allD(), t = this.allT(), c = this.allC();
    g.clearRect(0, 0, this.W, this.Hh);
    g.font = "12px " + getComputedStyle(document.body).fontFamily; g.textBaseline = "middle";
    // after the paper's sample
    const xp = this.x(this.lastPaper + 1);
    if (xp < B.r) { g.fillStyle = C.grid; g.globalAlpha = 0.55; g.fillRect(xp, B.t - 6, B.r - xp + 8, B.b - B.t + 6); g.globalAlpha = 1;
      if (this.tail && k > this.D.d.length) { g.fillStyle = C.sub; g.textAlign = "right"; g.fillText("after the paper's sample", B.r + 4, B.t - 14); } }
    // grid
    g.strokeStyle = C.grid; g.lineWidth = 1; g.setLineDash([1.5, 3]);
    for (const v of [-10, -5, 5, 10]) { g.beginPath(); g.moveTo(B.l, this.y(v)); g.lineTo(B.r, this.y(v)); g.stroke(); }
    g.setLineDash([]); g.fillStyle = C.sub; g.textAlign = "right";
    for (const v of [-10, -5, 0, 5, 10]) g.fillText(v === 0 ? "0" : (v > 0 ? v : "−" + -v), B.l - 8, this.y(v));
    g.textAlign = "center";
    const y0 = new Date(this.EPOCH + d[0] * 864e5).getUTCFullYear();
    for (let yr = Math.ceil(y0 / 10) * 10; yr <= 2030; yr += 10) { const px = this.x((Date.UTC(yr, 0, 1) - this.EPOCH) / 864e5); if (px <= B.r) g.fillText(yr, px, B.b + 14); }
    // in-band envelope
    const lastCol = k > 0 ? this.colOf[Math.min(k, d.length) - 1] : -1;
    g.strokeStyle = C.trace; g.lineWidth = 1.1;
    g.beginPath();
    for (let j = 0; j <= lastCol; j++) { if (isNaN(this.cmin[j])) continue; const px = B.l + j + 0.5; g.moveTo(px, this.y(this.cmin[j])); g.lineTo(px, this.y(this.cmax[j]) - 0.5); }
    g.stroke();
    // 1% bars
    g.strokeStyle = C.ink; g.globalAlpha = 0.5; g.setLineDash([1.2, 2.4]); g.lineWidth = 1;
    for (const s of [1, -1]) { g.beginPath(); let st = false; for (let j = 0; j <= lastCol; j++) { if (isNaN(this.cbar[j])) continue; const px = B.l + j, py = this.y(s * this.cbar[j]); if (!st) { g.moveTo(px, py); st = true; } else g.lineTo(px, py); } g.stroke(); }
    g.setLineDash([]); g.globalAlpha = 1;
    // zero line
    g.strokeStyle = C.faint; g.beginPath(); g.moveTo(B.l, this.y(0)); g.lineTo(B.r, this.y(0)); g.stroke();
    // hits beyond the bar
    g.lineWidth = 1.2;
    for (const i of this.hits) { if (i >= k) break; const s = t[i] > 0 ? 1 : -1, px = this.x(d[i]);
      g.strokeStyle = s > 0 ? C.pos : C.neg; g.beginPath(); g.moveTo(px, this.y(s * c[i])); g.lineTo(px, this.y(t[i])); g.stroke(); }
    // labels
    this.drawLabels(g, C, k);
    // sweep tip
    if (!this.done && k > 0 && k <= d.length) { const px = this.x(d[k - 1]); g.strokeStyle = C.sub; g.globalAlpha = 0.6; g.beginPath(); g.moveTo(px, B.t - 4); g.lineTo(px, B.b); g.stroke(); g.globalAlpha = 1; }
    if (this.ring) this.drawRing(g, C);
    if (this.done && this.tail) this.drawLatest(g, C);
    if (this.hover >= 0) { const px = this.x(d[this.hover]); g.strokeStyle = C.sub; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(px, B.t - 4); g.lineTo(px, B.b); g.stroke(); g.setLineDash([]); }
  }
  drawLabels(g, C, k) {
    const narrow = this.W < 640, B = this.box, keep = narrow ? new Set(["Cuban\nMissile\nCrisis", "Soviet invasion\nof Afghanistan", "9/11", "Ukraine", "Nixon's fiscal-1971\nbudget", "Sequestration"]) : null;
    const placed = [];
    g.font = `600 ${narrow ? 11 : 12.5}px ` + getComputedStyle(document.body).fontFamily;
    for (const L of this.labels) {
      if (L.i >= k || (keep && !keep.has(L.label))) continue;
      const lines = narrow ? [L.label.replace(/\n/g, " ")] : L.label.split("\n");
      const w = Math.max(...lines.map((s) => g.measureText(s).width)), px = this.x(this.D.d[L.i]), tip = this.y(this.D.t[L.i]);
      const cx = Math.min(Math.max(px, B.l + w / 2 + 2), this.W - w / 2 - 2);   // the label's centre, kept on the canvas; the leader stays at px
      const lh = narrow ? 12 : 14, hgt = lh * lines.length;
      // first free slot, moving away from the edge: above the band for positive news, below it for negative news
      let ty = L.sign > 0 ? B.t + 2 : B.b - 10 - hgt + lh;
      const hit = (y) => placed.some((q) => cx - w / 2 - 5 < q.x1 && cx + w / 2 + 5 > q.x0 && y - lh < q.y1 && y - lh + hgt > q.y0);
      while (hit(ty)) ty += L.sign > 0 ? 4 : -4;
      placed.push({ x0: cx - w / 2, x1: cx + w / 2, y0: ty - lh, y1: ty - lh + hgt });
      const age = this.labelAge ? Math.min(1, (performance.now() - (this.labelAge[L.label] || 0)) / 500) : 1;
      g.globalAlpha = age;
      g.strokeStyle = C.faint; g.lineWidth = 0.8; g.beginPath();
      const ly = L.sign > 0 ? ty + (lines.length - 1) * lh + 8 : ty - 8;
      g.moveTo(px, ly); g.lineTo(px, tip + (L.sign > 0 ? -3 : 3)); g.stroke();
      g.fillStyle = L.sign > 0 ? C.pos : C.neg; g.textAlign = "center";
      lines.forEach((s, q) => g.fillText(s, cx, ty + q * lh));
      g.globalAlpha = 1;
    }
  }
  drawRing(g, C) {
    const R = this.ring, a = (performance.now() - R.t0) / 700; if (a > 1) { this.ring = null; return; }
    g.strokeStyle = R.s > 0 ? C.pos : C.neg; g.globalAlpha = 1 - a; g.lineWidth = 2;
    g.beginPath(); g.arc(R.x, R.y, 4 + 22 * a, 0, 2 * Math.PI); g.stroke(); g.globalAlpha = 1;
  }
  drawLatest(g, C) {
    const d = this.tail.d, t = this.tail.t, c = this.tail.c, i = d.length - 1, px = this.x(d[i]), py = this.y(t[i]);
    const beyond = Math.abs(t[i]) >= c[i];
    g.strokeStyle = beyond ? (t[i] > 0 ? C.pos : C.neg) : C.ink; g.lineWidth = 1.6;
    g.beginPath(); g.arc(px, py, 6, 0, 2 * Math.PI); g.stroke();
  }

  /* ---- the sweep: slow near the pulse events, labels fade in as it passes ---- */
  play(seconds = 9) {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { this.k = this.allD().length; this.done = true; this.draw(); this.tally(); if (this.opt.onDone) this.opt.onDone(); return; }
    const d = this.allD(), n = d.length, pul = this.labels.filter((L) => this.pulse.includes(L.label)).map((L) => L.i);
    const cost = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) { let w = 1; for (const e of pul) { const z = (i - e) / 70; w += 9 * Math.exp(-z * z); } cost[i + 1] = cost[i] + w; }
    this.cost = cost; this.T = seconds * 1000; this.tau = 0; this.done = false; this.playing = true; this.labelAge = {}; this.passed = new Set();
    this.last = performance.now(); this.k = 0; this.loop();
  }
  loop() {
    if (!this.playing) return;
    const now = performance.now(); this.tau += now - this.last; this.last = now;
    const n = this.cost.length - 1, target = (this.tau / this.T) * this.cost[n];
    let lo = 0, hi = n; while (lo < hi) { const m = (lo + hi) >> 1; if (this.cost[m] < target) lo = m + 1; else hi = m; }
    const prevK = this.k; this.k = Math.min(n, Math.max(1, lo));
    for (const L of this.labels) if (L.i < this.k && L.i >= prevK && !this.passed.has(L.label)) {
      this.passed.add(L.label); this.labelAge[L.label] = now;
      if (this.pulse.includes(L.label)) this.ring = { x: this.x(this.D.d[L.i]), y: this.y(this.D.t[L.i]), s: L.sign, t0: now };
    }
    if (this.k >= n) { this.k = this.allD().length; this.done = true; this.playing = false; if (this.opt.onDone) this.opt.onDone(); }
    this.draw(); this.tally();
    if (this.playing || this.ring) requestAnimationFrame(() => (this.playing ? this.loop() : this.fadeRing()));
  }
  fadeRing() { this.draw(); if (this.ring) requestAnimationFrame(() => this.fadeRing()); }
  pause() { this.playing = false; }
  resume() { if (!this.done && !this.playing && this.cost) { this.playing = true; this.last = performance.now(); this.loop(); } }
  tally() {
    const k = Math.min(this.k, this.D.d.length), d = this.allD();   // tallies count the paper's sample only
    let b = 0; for (const i of this.hits) { if (i < k) b++; else break; }
    document.getElementById("tally-n").textContent = k.toLocaleString("en-US");
    document.getElementById("tally-b").textContent = b.toLocaleString("en-US");
    const dt = new Date(this.EPOCH + d[Math.max(0, Math.min(this.k, d.length) - 1)] * 864e5);
    document.getElementById("flip").textContent = H.MON[dt.getUTCMonth()] + " " + dt.getUTCFullYear();
  }

  /* ---- hover and click ---- */
  pick(e) {
    if (!this.box) return -1;
    const r = this.cv.getBoundingClientRect(), px = e.clientX - r.left, d = this.allD();
    if (px < this.box.l || px > this.box.r) return -1;
    const dd = this.xinv(px); let lo = 0, hi = d.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (d[m] < dd) lo = m + 1; else hi = m; }
    // within the column, prefer the session with the largest |t| so that hits are easy to hit
    const j = this.colOf[lo]; let best = lo, bt = -1;
    for (let i = Math.max(0, lo - 30); i < Math.min(d.length, lo + 30); i++) if (this.colOf[i] === j && Math.abs(this.allT()[i]) > bt) { bt = Math.abs(this.allT()[i]); best = i; }
    return best < this.k ? best : -1;
  }
  onMove(e) {
    const i = this.pick(e); this.hover = i; this.draw();
    if (i < 0) { this.tip(null); return; }
    const d = this.allD()[i], t = this.allT()[i], c = this.allC()[i], L = this.labels.find((x) => x.i === i && i < this.D.d.length);
    const r = this.cv.getBoundingClientRect();
    this.tip(`<b>${H.dstr(this.iso(d))}</b>${L ? " · " + L.label.replace(/\n/g, " ") : ""}${i >= this.D.d.length ? " · after the paper's sample" : ""}<br><span class="num">t = ${H.tf(t)}</span> · 1% bar ${c.toFixed(2)} · ${this.hits.includes(i) ? "beyond" : "inside"}<br><span style="opacity:.7">click to open the day</span>`,
      e.clientX - r.left, e.clientY - r.top);
  }
  tip(html, x, y) {
    const T = document.getElementById("radar-tip"); if (!html) { T.style.opacity = 0; return; }
    T.innerHTML = html; T.style.opacity = 1;
    const w = T.offsetWidth; T.style.left = Math.min(Math.max(0, x - w / 2), this.W - w) + "px"; T.style.top = Math.max(0, y - 70) + "px";
  }
}
