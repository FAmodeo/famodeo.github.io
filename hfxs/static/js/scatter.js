/* CC Opus 5.5 — one day, one line: contractors' returns net of their loadings against reliance (Frisch-Waugh: the line
   alpha + gamma*lambda through these points is the day's regression line). Circle = alpha (no defense sales), square =
   alpha + gamma (sells only to the Pentagon). Filled when significant at 1%; the line is coloured when the slope is. */
class Scatter {
  constructor(svg) {
    this.svg = svg; this.prev = null; this.anim = 0; this.hit = null; this.cur = null;
    // a session's dots wake one at a time: the nearest within reach of the pointer (a tap on phones)
    const near = (e) => {
      if (!this.hit) return null;
      const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
      const q = p.matrixTransform(svg.getScreenCTM().inverse());
      let best = null, d2 = 14 * 14;
      for (const h of this.hit) { const d = (h.cx - q.x) ** 2 + (h.cy - q.y) ** 2; if (d < d2) { d2 = d; best = h; } }
      return best;
    };
    const on = (e) => { const h = near(e); if ((h && h.p.t) !== this.cur) { this.cur = h && h.p.t; this.wake(); } };
    svg.addEventListener("pointermove", on);
    svg.addEventListener("pointerdown", on);
    svg.addEventListener("pointerleave", () => { if (this.cur) { this.cur = null; this.wake(); } });
  }
  wake() {
    const { el, clear, txt, css, fmt } = H, g = this.hov;
    if (!g) return;
    clear(g);
    for (const a of this.faded || []) a.removeAttribute("opacity");
    this.faded = [];
    const h = this.cur && this.hit && this.hit.find((u) => u.p.t === this.cur);
    if (!h) return;
    const { box } = this, C = { ink: css("--ink"), sub: css("--sub"), card: css("--card") };
    const guide = { stroke: C.sub, "stroke-width": 1, "stroke-dasharray": "2 3", opacity: 0.7 };
    el("line", Object.assign({ x1: box.l, x2: h.cx, y1: h.cy, y2: h.cy }, guide), g);
    el("line", Object.assign({ x1: h.cx, x2: h.cx, y1: h.cy, y2: box.b }, guide), g);
    const tag = (x, y, s, anchor) => {                       // a small reading on an axis, on a patch that hides the tick label below it
      const t = txt(g, x, y, s, { "text-anchor": anchor, fill: C.ink, "font-size": 11.5, class: "num" });
      const b = t.getBBox();
      for (const a of this.svg.querySelectorAll(".ax text")) {   // tick labels it overlaps step back
        const c = a.getBBox();
        if (c.x < b.x + b.width + 3 && c.x + c.width > b.x - 3 && c.y < b.y + b.height && c.y + c.height > b.y) { a.setAttribute("opacity", 0.12); this.faded.push(a); }
      }
      g.insertBefore(el("rect", { x: b.x - 3, y: b.y - 1, width: b.width + 6, height: b.height + 2, rx: 3, fill: C.card }), t);
    };
    tag(box.l - 8, h.cy + 4, `${fmt(h.p.y, 2)}%`, "end");
    tag(h.cx, box.b + 18, h.p.x.toFixed(2), "middle");
    el("circle", { cx: h.cx, cy: h.cy, r: 6, fill: C.ink, stroke: C.card, "stroke-width": 2 }, g);
    const right = h.p.x > 0.8;                       // past 0.8 the ticker sits left, clear of the square
    txt(g, h.cx + (right ? -9 : 9), h.cy - 9, h.p.t, { fill: C.ink, "font-size": 13.5, "font-weight": 700, class: "halo", "text-anchor": right ? "end" : "start" });
  }

  render(S) {
    const from = this.prev || S; this.prev = S;
    const t0 = performance.now(), dur = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 650, id = ++this.anim;
    const ease = (u) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);
    const step = (now) => {
      if (id !== this.anim) return;
      const u = dur ? Math.min(1, (now - t0) / dur) : 1, e = ease(u);
      const mix = (a, b) => a + (b - a) * e;
      this.draw(S, { alpha: mix(from.alpha, S.alpha), news: mix(from.alpha + from.gamma, S.alpha + S.gamma), ymax: mix(this.ymax(from), this.ymax(S)), fade: e });
      if (u < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  ymax(S) {
    const v = [Math.abs(S.alpha), Math.abs(S.alpha + S.gamma), ...(S.points || []).map((p) => Math.abs(p.y))];
    return Math.max(S.mode === "toy" ? 12 : 3, ...v) * 1.18;
  }
  draw(S, A) {
    const { el, clear, txt, css, nice, fmt } = H, svg = this.svg; clear(svg);
    const Z = H.fit(svg, 760, 430, 340), m = A.ymax;                     // P12: phones draw at their own scale
    const box = Z.narrow ? { l: 44, r: Z.W - 40, t: 26, b: Z.H - 52 } : { l: 56, r: 690, t: 26, b: 372 };
    const F = frame(svg, box, [-0.05, 1.07], [-m, m], { xt: Z.narrow ? [0, 0.5, 1] : [0, 0.25, 0.5, 0.75, 1], yt: nice(-m * 0.95, m * 0.95, 4), yfmt: (v) => v + "%",
      xlab: Z.narrow ? "Reliance on Pentagon purchases, λ" : "Reliance on Pentagon purchases, λ (contracts / sales)", ylab: S.mode === "toy" ? "return on the day, %" : "net return, %" });
    const C = { ink: css("--ink"), sub: css("--sub"), pos: css("--pos"), neg: css("--neg"), quiet: css("--quiet"), pts: css("--pts"), faint: css("--faint") };
    for (const xv of [0, 1]) el("line", { x1: F.x(xv), x2: F.x(xv), y1: box.t, y2: box.b, stroke: C.faint, "stroke-dasharray": "3 4", opacity: 0.6 }, F.g);
    el("line", { x1: box.l, x2: box.r, y1: F.y(0), y2: F.y(0), class: "zero" }, F.g);
    const crit = S.crit1 || Infinity, sg = Math.abs(S.t_gamma) >= crit, sa = Math.abs(S.t_alpha) >= crit, ss = Math.abs(S.t_news) >= crit;
    const gcol = S.gamma > 0 ? C.pos : C.neg, ncol = A.news > 0 ? C.pos : C.neg;
    if (S.stamp) {                                   // phones: the stamp sits in the right-hand corner away from the square and its label
      const n = Z.narrow, yy = !n ? box.t + 18 : A.news >= 0 ? box.b - 10 : box.t + 18;
      txt(F.g, n ? box.r - 6 : box.l + 12, yy, S.stamp, Object.assign(S.mode === "toy" ? { fill: C.faint, "font-size": 13, "font-style": "italic" } : { fill: C.sub, "font-size": 14, "font-weight": 600 }, n ? { "text-anchor": "end" } : {}));
    }
    if (S.cloud)        // the example's other contractors, faded: the line is a fit through a cloud
      for (const p of S.cloud) el("circle", { cx: F.x(p.x), cy: F.y(p.y), r: 5.5, fill: C.faint, "fill-opacity": 0.32 * A.fade }, F.g);
    // contractors; a name is written only where it clears the circle's and the square's labels and the other names
    const named = new Set(S.named || ["LMT", "LK", "BA"]);
    // the paper's labels (fig:two_firms): circle = commercial news, square = defense news, slope = their gap
    const y0 = F.y(A.alpha) + (A.alpha > A.news ? -14 : 22), y1 = F.y(A.news) + (A.news >= A.alpha ? -16 : 26);
    const t0 = `α: commercial news, ${fmt(A.alpha, 1)}%`, t1 = `α + γ: defense news, ${fmt(A.news, 1)}%`;
    const greek = (el_, str) => { el_.innerHTML = str.replace(/[αγ]/g, (g) => `<tspan font-style="italic">${g}</tspan>`); return el_; };
    const taken = [{ x0: F.x(0) + 16, x1: F.x(0) + 16 + t0.length * 6.6, y: y0 }, { x0: F.x(1) - 14 - t1.length * 7.2, x1: F.x(1) - 14, y: y1 }];
    const clear_ = (b) => !taken.some((o) => b.x0 < o.x1 + 4 && b.x1 > o.x0 - 4 && Math.abs(b.y - o.y) < 15);
    const wakes = S.mode === "day" && S.points && S.points.length;   // session dots rest quiet and wake on hover (wake())
    this.hit = wakes ? [] : null;
    if (S.points) {
      for (const p of S.points) {
        const c = el("circle", { cx: F.x(p.x), cy: F.y(p.y), r: S.mode === "toy" ? 7 : 3.6, fill: wakes ? C.quiet : C.pts, "fill-opacity": (S.mode === "toy" ? 1 : wakes ? 0.45 : 0.78) * A.fade }, F.g);
        if (wakes) this.hit.push({ p, cx: F.x(p.x), cy: F.y(p.y) });
        else { const ti = el("title", {}, c); ti.textContent = `${p.name}: reliance ${p.x.toFixed(2)}, ${fmt(p.y, 2)}%`; }
        if (S.mode === "toy" || named.has(p.t)) {
          const right = p.x > (Z.narrow ? 0.5 : 0.8), w = p.name.length * 6.6, x = F.x(p.x) + (right ? -10 : 10);   // phones: names on the left past mid-reliance
          const box_ = (y) => ({ x0: right ? x - w : x, x1: right ? x : x + w, y });
          const y = [F.y(p.y) + 16, F.y(p.y) - 9].find((yy) => S.mode === "toy" || clear_(box_(yy)));
          if (y === undefined) continue;
          taken.push(box_(y));
          txt(F.g, x, y, p.name, { class: "subt halo", "font-size": 13, opacity: A.fade, "text-anchor": right ? "end" : "start" });
        }
      }
    }
    // the line, the circle and the square
    el("line", { x1: F.x(0), x2: F.x(1), y1: F.y(A.alpha), y2: F.y(A.news), stroke: sg ? gcol : C.quiet, "stroke-width": 3.2, "stroke-linecap": "round" }, F.g);
    el("circle", { cx: F.x(0), cy: F.y(A.alpha), r: 8, fill: sa ? C.ink : C.card || "none", "fill-opacity": sa ? 1 : 0, stroke: C.ink, "stroke-width": 2 }, F.g);
    el("rect", { x: F.x(1) - 8, y: F.y(A.news) - 8, width: 16, height: 16, fill: ss ? ncol : "none", stroke: ncol, "stroke-width": 2.2 }, F.g);
    greek(txt(F.g, F.x(0) + 16, y0, t0, { fill: C.sub, "font-size": 13, class: "halo" }), t0);
    greek(txt(F.g, F.x(1) - 14, y1, t1, { fill: ncol, "font-size": 13.5, "font-weight": 600, "text-anchor": "end", class: "halo" }), t1);
    if (S.mode === "toy") {   // the slope as the gap between square and circle
      const xb = F.x(1.035);
      el("path", { d: `M${xb - 4},${F.y(A.alpha)}H${xb}V${F.y(A.news)}H${xb - 4}`, fill: "none", stroke: C.sub, "stroke-width": 1.2 }, F.g);
      const tg = `γ = ${(A.news - A.alpha).toFixed(0)}`;
      greek(txt(F.g, xb + 6, (F.y(A.alpha) + F.y(A.news)) / 2 + 4, tg, { fill: C.sub, "font-size": 13 }), tg);
    }
    this.box = box; this.hov = el("g", { "pointer-events": "none" }, F.g);   // on top of everything; kept awake through redraws
    this.wake();
  }
}

const TOY = {   // the paper's fig:two_firms: defense business +10%, private business -4%; each return weights them by reliance
  mode: "toy", alpha: -4, gamma: 14, t_alpha: 99, t_gamma: 99, t_news: 99, crit1: 1, stamp: "An example",
  cloud: (() => { let z = 11; const u = () => (z = (z * 16807) % 2147483647) / 2147483647, out = [];   // fixed draw, same every load
    for (let k = 0; k < 22; k++) { const x = 0.04 + 0.92 * u(); out.push({ x, y: -4 + 14 * x + (u() + u() + u() - 1.5) * 2.6 }); } return out; })(),
  points: [{ t: "BA", name: "Boeing", x: 0.30, y: 0.30 * 10 + 0.70 * -4 }, { t: "LMT", name: "Lockheed Martin", x: 0.64, y: 0.64 * 10 + 0.36 * -4 }],
};

function dayReadout(S, live) {
  const { fmt, dstr } = H;
  if (S.mode === "toy") return `<p>An example: contractors' defense business gains 10%, their commercial business loses 4%.</p><p>The line through Boeing (reliance 0.30) and Lockheed (0.64): −4% at zero reliance, +10% at full.</p>`;
  const beyond = S.beyond !== undefined ? S.beyond : Math.abs(S.t_news) >= S.crit1;     // the stored full-precision flag
  const pill = beyond ? `<span class="pill ${S.alpha + S.gamma > 0 ? "pos" : "neg"}">beyond the 1% bar</span>` : `<span class="pill none">inside the 1% bar</span>`;
  const who = S.points ? `${S.points.length} contractors` : `${S.n} contractors`;
  return `<p><b>${dstr(S.date)}</b> · ${who} · defense news <b class="num">${fmt(S.alpha + S.gamma, 2)}%</b> (<i>t</i> ${H.tf(S.t_news)}; bar ${S.crit1.toFixed(2)}) ${pill}</p>` +
    `<p class="num">slope ${fmt(S.gamma, 2)} (<i>t</i> ${H.tf(S.t_gamma)}) · intercept ${fmt(S.alpha, 2)} (<i>t</i> ${H.tf(S.t_alpha)})</p>`;
}
