/* CC Opus 5.5 — small SVG helpers and the paper charts (§4, §5). No libraries. */
const H = (() => {
  const NS = "http://www.w3.org/2000/svg";
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const el = (tag, attrs = {}, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) e.setAttribute(k, v);
    if (parent) parent.appendChild(e);
    return e;
  };
  const clear = (svg) => { while (svg.firstChild) svg.removeChild(svg.firstChild); };
  const lin = (d0, d1, r0, r1) => { const f = (x) => r0 + (x - d0) * (r1 - r0) / (d1 - d0); f.inv = (y) => d0 + (y - r0) * (d1 - d0) / (r1 - r0); return f; };
  const nice = (lo, hi, n = 5) => {
    const span = hi - lo, raw = span / n, mag = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= n) || 10 * mag;
    const out = []; for (let v = Math.ceil(lo / st) * st; v <= hi + 1e-9; v += st) out.push(+v.toFixed(10)); return out;
  };
  const fmt = (x, k = 1) => (x > 0 ? "+" : x < 0 ? "−" : "") + Math.abs(x).toFixed(k);
  const tf = (x, k = 2) => (x < 0 ? "−" : "") + Math.abs(x).toFixed(k);          // t-statistics: no plus sign, true minus
  const path = (xs, ys) => xs.map((x, i) => (i ? "L" : "M") + x.toFixed(1) + "," + ys[i].toFixed(1)).join("");
  const area = (xs, lo, hi) => path(xs, hi) + "L" + xs.slice().reverse().map((x, i) => x.toFixed(1) + "," + lo[lo.length - 1 - i].toFixed(1)).join("L") + "Z";
  const symm = (...arrs) => { const m = Math.max(...arrs.flat().filter((v) => v !== null && isFinite(v)).map(Math.abs)); return m * 1.12 || 1; };
  const txt = (parent, x, y, s, attrs = {}) => { const t = el("text", Object.assign({ x, y }, attrs), parent); t.textContent = s; return t; };
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const dstr = (iso) => { const [y, m, d] = iso.split("-").map(Number); return `${d} ${MON[m - 1]} ${y}`; };
  // phones (P12): below 640 px a chart is drawn at the screen's own scale, so its type keeps its nominal size
  const fit = (svg, W0, H0, Hn) => {
    const vw = document.documentElement.clientWidth || innerWidth, narrow = vw < 640;
    const W = narrow ? Math.max(280, Math.round((svg.parentElement && svg.parentElement.clientWidth) || vw - 36)) : W0;
    svg.setAttribute("viewBox", `0 0 ${W} ${narrow ? Hn : H0}`);
    return { W, H: narrow ? Hn : H0, narrow };
  };
  // data: from the server, or from the offline copy's embedded snapshot (D20)
  const get = async (u) => {
    const O = window.HFXS_OFFLINE;
    if (O && !u.startsWith("/api/review")) {         // comments: a review server when one serves the copy (kit), else none
      let m;
      if ((m = u.match(/\/static\/data\/(\w+)\.json/))) return O.data[m[1]];
      if ((m = u.match(/\/api\/day\/([\d-]+)/))) { if (O.days[m[1]]) return { date: m[1], points: O.days[m[1]] }; throw new Error("not in the offline copy"); }
      if (u.startsWith("/api/live")) return O.live;
      throw new Error("offline: " + u);
    }
    const r = await fetch(u); if (!r.ok) throw new Error(u + " " + r.status); return r.json();
  };
  return { css, el, clear, lin, nice, fmt, tf, path, area, symm, txt, MON, dstr, get, fit };
})();

/* ---- axes in a box: returns {x, y, g} ---- */
function frame(svg, box, xd, yd, opt = {}) {
  const { el, lin, nice, txt } = H;
  const g = el("g", {}, svg), ax = el("g", { class: "ax" }, g);
  const x = lin(xd[0], xd[1], box.l, box.r), y = lin(yd[0], yd[1], box.b, box.t);
  for (const v of opt.yt || nice(yd[0], yd[1], 4)) {
    el("line", { x1: box.l, x2: box.r, y1: y(v), y2: y(v), "stroke-dasharray": "1.5 3" }, ax);
    txt(ax, box.l - 8, y(v) + 4, (opt.yfmt || ((u) => u))(v), { "text-anchor": "end" });
  }
  for (const v of opt.xt || nice(xd[0], xd[1], 6)) txt(ax, x(v), box.b + 18, (opt.xfmt || ((u) => u))(v), { "text-anchor": "middle" });
  if (opt.xlab) txt(ax, (box.l + box.r) / 2, box.b + 38, opt.xlab, { "text-anchor": "middle" });
  if (opt.ylab) opt.ylab.split("\n").reverse().forEach((s, i) => txt(ax, box.l, box.t - 10 - 14 * i, s, { "text-anchor": "start" }));
  return { x, y, g };
}

/* ---- IRF panel: bands 90/68 tinted, line, zero line on top, symmetric y (house rules) ---- */
function irfPanel(svg, box, series, title, opt = {}) {
  const { el, path, area, symm, txt, css } = H;
  const hmax = Math.max(...series.map((s) => s.h[s.h.length - 1]));
  const m = opt.ymax || symm(...series.map((s) => s.hi90), ...series.map((s) => s.lo90));
  const F = frame(svg, box, [0, hmax], [-m, m], { xt: opt.xt || [0, 4, 8, 12, 16, 20], xlab: opt.xlab || "quarters after the shock", ylab: title });
  for (const s of series) {
    const xs = s.h.map(F.x);
    el("path", { d: area(xs, s.lo90.map(F.y), s.hi90.map(F.y)), fill: s.color, opacity: 0.13 }, F.g);
    el("path", { d: area(xs, s.lo68.map(F.y), s.hi68.map(F.y)), fill: s.color, opacity: 0.22 }, F.g);
    if (s.weak) {                                                        // the paper's Fig. 13: thin dots where the first-stage F is below 10
      el("path", { d: path(xs, s.b.map(F.y)), fill: "none", stroke: s.color, "stroke-width": 1.4, "stroke-dasharray": "1.5 3" }, F.g);
      for (let j = 1; j < xs.length; j++) if (!s.weak[j - 1] && !s.weak[j])
        el("path", { d: path([xs[j - 1], xs[j]], [F.y(s.b[j - 1]), F.y(s.b[j])]), fill: "none", stroke: s.color, "stroke-width": 2.4 }, F.g);
    } else el("path", { d: path(xs, s.b.map(F.y)), fill: "none", stroke: s.color, "stroke-width": 2.4, "stroke-dasharray": s.dash || null }, F.g);
    if (s.label) txt(F.g, xs[xs.length - 1] + 6, F.y(s.b[s.b.length - 1]) + 4, s.label, { fill: s.color, "font-size": 13, "font-weight": 600 });
  }
  el("line", { x1: box.l, x2: box.r, y1: F.y(0), y2: F.y(0), class: "zero" }, F.g);
  return F;
}

/* ---- §4: event strip + priced vs unpriced defense spending ---- */
function drawPriced(E, onPick) {
  const { el, clear, lin, txt, css, fmt } = H;
  const s = document.getElementById("strip"); clear(s);
  const Z = H.fit(s, 760, 145, 150), box = { l: Z.narrow ? 16 : 46, r: Z.W - (Z.narrow ? 16 : 30), t: 22, b: Z.H - 27 };
  const yr = (iso) => { const [y, m] = iso.split("-").map(Number); return y + (m - 0.5) / 12; };
  const x = lin(1960.5, 2016, box.l, box.r), mid = (box.t + box.b) / 2;
  const big = Math.sqrt(Math.max(...E.events.map((e) => Math.abs(e.news))));
  const hy = (v) => mid - Math.sign(v) * (6 + (box.b - box.t) / 2 * 0.86 * Math.sqrt(Math.abs(v)) / big);   // signed square root
  const ax = el("g", { class: "ax" }, s);
  for (const v of Z.narrow ? [1960, 1980, 2000] : [1960, 1970, 1980, 1990, 2000, 2010]) txt(ax, x(v), box.b + 18, v, { "text-anchor": "middle" });
  el("line", { x1: box.l, x2: box.r, y1: mid, y2: mid, class: "zero" }, s);
  for (const e of E.events) {
    const col = e.news > 0 ? css("--pos") : css("--neg"), priced = e.outcome !== "not priced", px = x(yr(e.rz_date)), py = hy(e.news);
    el("line", { x1: px, x2: px, y1: mid, y2: py, stroke: col, "stroke-width": 1.4, opacity: 0.8 }, s);
    const c = el("circle", { cx: px, cy: py, r: 4.6, fill: priced ? col : css("--card"), stroke: col, "stroke-width": 1.6, tabindex: 0, style: "cursor:pointer" }, s);
    const t = el("title", {}, c); t.textContent = `${e.name} (${e.q.toUpperCase()}): ${fmt(e.news, 2)}% of GDP · ${priced ? "priced" : "not priced"}`;
    c.addEventListener("click", () => onPick(e)); c.addEventListener("keydown", (k) => { if (k.key === "Enter") onPick(e); });
  }
  txt(s, box.l, 12, Z.narrow ? "filled = priced · hollow = not priced" : "filled = priced · hollow = not priced · height = news in % of GDP (square-root scale)", { class: "subt", "font-size": 12 });

  const p = document.getElementById("pu"); clear(p);
  const I = E.priced_unpriced;
  const mk = (k, color, label, dash) => Object.assign({}, I[k], { color, label, dash });
  const Q = H.fit(p, 760, 330, 280);
  irfPanel(p, Q.narrow ? { l: 40, r: Q.W - 66, t: 48, b: Q.H - 44 } : { l: 46, r: 640, t: 34, b: 286 },
    [mk("gk_gdef_unpriced", css("--quiet"), "unpriced", "6 4"), mk("gk_gdef_priced", css("--ink"), "priced")],
    Q.narrow ? "defense spending, % of potential GDP,\nper 1% of GDP of news" : "defense spending, % of potential GDP, per 1% of GDP of news", { ymax: 0.34, xt: Q.narrow ? [0, 8, 16] : null });
}

/* ---- drawer: one RZ event ---- */
function openEvent(e) {
  const { el, clear, txt, fmt, css, path, area, dstr } = H;
  const D = document.getElementById("drawer"), B = document.getElementById("drawer-body");
  const timing = { "at Ramey's date": "priced on Ramey and Zubairy's date", "earlier": "priced before Ramey and Zubairy's date",
    "later": "priced after Ramey and Zubairy's date", "not priced": "not priced" }[e.outcome] || e.outcome;
  let h = `<span class="badge">${e.q.toUpperCase()}</span><h3>${e.name}</h3>
    <p class="note">Ramey–Zubairy news: ${fmt(e.news, 2)}% of GDP (${e.bn > 0 ? "+" : "−"}$${Math.abs(e.bn)}bn), dated ${dstr(e.rz_date)}.</p>
    <p><span class="pill ${e.outcome === "not priced" ? "none" : (e.full > 0 ? "pos" : "neg")}">${timing}</span></p>`;
  if (e.outcome === "not priced") h += `<p class="note">Reason: ${e.reason || "see the Online Appendix"}.</p>`;
  B.innerHTML = h;
  for (const leg of e.legs) {
    const wrap = document.createElement("div");
    wrap.innerHTML = `<p class="note">Anchor date <b class="num">${dstr(leg.T)}</b> · full response <b class="num">${fmt(leg.full, 1)}%</b>, the average over trading days ${leg.a} to ${leg.b}.</p>`;
    const svg = el("svg", { viewBox: "0 0 500 258" });   // 258: room for the x-title's descenders
    wrap.appendChild(svg); B.appendChild(wrap);
    const nar = (document.documentElement.clientWidth || innerWidth) < 640;            // P12: the drawer fills a phone; draw at its scale
    const DW = nar ? Math.max(280, wrap.clientWidth || 320) : 500;
    if (nar) svg.setAttribute("viewBox", `0 0 ${DW} 258`);
    const lo = leg.v.map((v, i) => v - 1.645 * leg.se[i]), hi = leg.v.map((v, i) => v + 1.645 * leg.se[i]);
    const m = Math.max(...hi.map(Math.abs), ...lo.map(Math.abs)) * 1.1;
    const F = frame(svg, { l: 40, r: DW - 12, t: 20, b: 212 }, [leg.h[0], leg.h[leg.h.length - 1]], [-m, m],
      { xt: nar ? [-20, 0, 20, 40] : [-20, -10, 0, 10, 20, 30, 40], xlab: "trading days from the anchor date", ylab: "cumulative defense factor, %" });
    const col = leg.full > 0 ? css("--pos") : css("--neg");
    el("rect", { x: F.x(leg.a), width: F.x(leg.b) - F.x(leg.a), y: 20, height: 192, fill: col, opacity: 0.08 }, F.g);
    const xs = leg.h.map(F.x);
    el("path", { d: area(xs, lo.map(F.y), hi.map(F.y)), fill: col, opacity: 0.16 }, F.g);
    el("path", { d: path(xs, leg.v.map(F.y)), fill: "none", stroke: col, "stroke-width": 2.2 }, F.g);
    el("line", { x1: F.x(leg.a), x2: F.x(leg.b), y1: F.y(leg.full), y2: F.y(leg.full), stroke: css("--ink"), "stroke-width": 1.2, "stroke-dasharray": "3 3" }, F.g);
    el("line", { x1: F.x(0), x2: F.x(0), y1: 20, y2: 212, stroke: css("--faint") }, F.g);
    el("line", { x1: 40, x2: DW - 12, y1: F.y(0), y2: F.y(0), class: "zero" }, F.g);
  }
  D.scrollTop = 0; D.classList.add("open"); D.setAttribute("aria-hidden", "false");
}

/* ---- §5.1-5.2: sticks. The paper's nine labelled months are written on the chart; hovering a stick dims the others and
   names the news when the paper names it: the nine, a priced Table 1 event anchored in that month with the shock's sign,
   or a radar label of that sign. ---- */
function drawSeries(S, E, R) {
  const { el, clear, txt, css, symm, nice, fmt } = H;
  const s = document.getElementById("sticks"); clear(s);
  const Z = H.fit(s, 760, 340, 300), box = { l: Z.narrow ? 38 : 46, r: Z.W - (Z.narrow ? 10 : 25), t: 24, b: Z.H - 40 };
  const t = S.m.map((m) => { const [y, mo] = m.split("-").map(Number); return y + (mo - 0.5) / 12; });
  const m = symm(S.v);
  const F = frame(s, box, [1960.5, 2024.75], [-m, m], { xt: Z.narrow ? [1960, 1980, 2000, 2020] : [1960, 1970, 1980, 1990, 2000, 2010, 2020], yt: nice(-m, m, 4), yfmt: (v) => v + "%" });
  const MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const mname = (k) => { const [y, mo] = k.split("-").map(Number); return `${MONTH[mo - 1]} ${y}`; };
  const val = Object.fromEntries(S.m.map((k, i) => [k, S.v[i]]));
  const names = {}, sg = (x) => Math.sign(x);
  for (const L of S.labels || []) names[L.m] = L.name;
  for (const e of (E && E.events) || []) for (const g of e.legs) {
    const k = g.T.slice(0, 7);
    if (!names[k] && val[k] && sg(val[k]) === sg(g.full) && sg(g.full) === sg(e.news)) names[k] = e.name;
  }
  for (const L of (R && R.labels) || []) {
    const k = new Date(Date.UTC(1960, 0, 1) + L.d * 864e5).toISOString().slice(0, 7);
    if (!names[k] && val[k] && sg(val[k]) === L.sign) names[k] = L.label.replace(/\n/g, " ");
  }
  const FEW = new Set(["1961-07", "1970-02", "1980-01", "1989-11", "2001-09", "2013-01", "2016-11"]);   // phones: seven of the nine; a tap names the rest
  const lab = new Set((S.labels || []).map((L) => L.m).filter((k) => !Z.narrow || FEW.has(k))), placed = [];
  const hov = el("g", { "pointer-events": "none" });
  S.v.forEach((v, i) => {
    if (!v) return;
    const col = v > 0 ? css("--pos") : css("--neg"), x = F.x(t[i]), k = S.m[i];
    const g = el("g", { class: "stick", style: "cursor:default" }, F.g);
    el("line", { x1: x, x2: x, y1: F.y(0), y2: F.y(v), stroke: col, "stroke-width": 1.8 }, g);
    el("circle", { cx: x, cy: F.y(v), r: 3.2, fill: S.aug[i] ? css("--card") : col, stroke: col, "stroke-width": 1.4 }, g);
    if (lab.has(k)) {        // a fixed label in the empty band above (below) the sticks, in the first free row, with a leader
      const w = names[k].length * 6.1 + 8, up = v > 0, band = up ? F.y(0.7 * m) : F.y(-0.62 * m);
      const xx = Math.min(Math.max(x, box.l + w / 2), box.r - w / 2);
      let row = 0;
      while (placed.some((b) => b.up === up && b.row === row && Math.abs(b.x - xx) < (b.w + w) / 2 + 6)) row++;
      placed.push({ x: xx, w, up, row });
      let y = band + (up ? -row * 14 : row * 14);
      if (up && F.y(v) - 9 < y) y = F.y(v) - 9;                                   // a head already in the band: label over it
      else el("line", { x1: x, x2: x, y1: up ? y + 4 : y - 12, y2: F.y(v), stroke: css("--faint"), "stroke-width": 0.8, "stroke-dasharray": "1.5 2.5" }, g);
      txt(g, xx, y, names[k], { class: "subt halo", "font-size": 11.5, "text-anchor": "middle" });
    }
    el("rect", { x: x - 4, width: 8, y: Math.min(F.y(0), F.y(v)) - 6, height: Math.abs(F.y(v) - F.y(0)) + 12, fill: "transparent" }, g);   // hit area
    g.addEventListener("mouseenter", () => {
      s.classList.add("dim"); g.classList.add("hot"); clear(hov);
      const head = `${mname(k)} · ${fmt(v, 1)}%${S.aug[i] ? " · narrative window" : ""}`, nm = names[k];
      const w = Math.max(head.length * 6.6, nm ? nm.length * 7.6 : 0) + 8, xx = Math.min(Math.max(x, box.l + w / 2), box.r - w / 2);
      const yy = v > 0 ? Math.max(box.t + 12, F.y(v) - (nm ? 34 : 16)) : Math.min(box.b - 14, F.y(v) + 22);
      if (nm) txt(hov, xx, yy, nm, { fill: col, "font-size": 13.5, "font-weight": 600, "text-anchor": "middle", class: "halo" });
      txt(hov, xx, yy + (nm ? 16 : 0), head, { class: "subt halo", "font-size": 12, "text-anchor": "middle" });
    });
    g.addEventListener("mouseleave", () => { s.classList.remove("dim"); g.classList.remove("hot"); clear(hov); });
  });
  el("line", { x1: box.l, x2: box.r, y1: F.y(0), y2: F.y(0), class: "zero" }, F.g);
  F.g.appendChild(hov);
  document.getElementById("series-readout").innerHTML =
    `<b class="num">${S.meta.nonzero}</b> of ${S.meta.months} months, July 1960 to September 2024; ${S.meta.augmented} added and ${S.meta.revised} revised by relaxing the test in the windows of priced events. Hover or tap a stick for its month.`;
}

/* ---- §5.3: two IRF panels ---- */
function drawEffects(X) {
  const { clear, css } = H;
  const s = document.getElementById("irfs"); clear(s);
  const one = (k) => Object.assign({}, X.irf[k], { color: css("--pos") });
  const Z = H.fit(s, 760, 320, 470);
  if (Z.narrow) {                                   // phones: the two panels stacked
    irfPanel(s, { l: 44, r: Z.W - 12, t: 30, b: 196 }, [one("gk_gdef")], "defense spending, % of potential GDP", { xt: [0, 4, 8, 12, 16, 20] });
    irfPanel(s, { l: 44, r: Z.W - 12, t: 272, b: 430 }, [one("gk_gdp")], "GDP, % of potential GDP", { xt: [0, 4, 8, 12, 16, 20] });
  } else {
    irfPanel(s, { l: 46, r: 360, t: 34, b: 272 }, [one("gk_gdef")], "defense spending, % of potential GDP");
    irfPanel(s, { l: 422, r: 736, t: 34, b: 272 }, [one("gk_gdp")], "GDP, % of potential GDP");
  }
  const M = X.mult, i = M.h.indexOf(20);
  document.getElementById("mult-note").innerHTML =
    `Five-year cumulative multiplier <b class="num">${M.M[i].toFixed(1)}</b>, 90% interval [${M.lo90[i].toFixed(2)}, ${M.hi90[i].toFixed(2)}]; first-stage F ${M.F[i].toFixed(1)}. Responses to a one-standard-deviation shock, with 68% and 90% bands.`;
  const m = document.getElementById("mult"); clear(m);
  const mm = Object.assign({}, M, { b: M.M, lo68: M.lo90, hi68: M.hi90, color: css("--pos"), weak: M.F.map((f) => f < 10) });
  const Zm = H.fit(m, 760, 300, 270);
  irfPanel(m, Zm.narrow ? { l: 40, r: Zm.W - 12, t: 42, b: Zm.H - 44 } : { l: 46, r: 700, t: 28, b: 256 }, [mm],
    Zm.narrow ? "cumulative GDP multiplier, dollars per dollar\n90% band; dotted where first-stage F < 10" : "cumulative GDP multiplier, dollars per dollar (90% band; dotted where first-stage F < 10)");   // y covers the whole band
}

/* ---- method drawer: contractors in the cross-section and their share of DoD obligations, by fiscal year ---- */
function drawCoverage(cov) {
  const { el, clear, lin, txt, css } = H, s = document.getElementById("coverage"); if (!s) return; clear(s);
  const Z = H.fit(s, 760, 230, 220), box = { l: Z.narrow ? 34 : 46, r: Z.W - (Z.narrow ? 40 : 60), t: Z.narrow ? 40 : 26, b: Z.H - 40 }, mx = Math.max(...cov.firms) * 1.1;
  const F = frame(s, box, [1960, 2025], [0, mx], { xt: Z.narrow ? [1961, 1980, 2000, 2020] : [1961, 1970, 1980, 1990, 2000, 2010, 2020],
    ylab: Z.narrow ? "contractors in the cross-section (bars)\nand % of DoD obligations (line)" : "contractors in the cross-section (bars) and % of DoD obligations (line)" });
  const w = (box.r - box.l) / 66;
  cov.fy.forEach((fy, i) => el("rect", { x: F.x(fy) - w * 0.4, width: w * 0.8, y: F.y(cov.firms[i]), height: F.y(0) - F.y(cov.firms[i]), fill: css("--quiet"), opacity: 0.6 }, F.g));
  const y2 = lin(0, 100, box.b, box.t);
  el("path", { d: H.path(cov.fy.map(F.x), cov.share.map(y2)), fill: "none", stroke: css("--pos"), "stroke-width": 2 }, F.g);
  for (const v of [0, 50, 100]) txt(F.g, box.r + 6, y2(v) + 4, v + "%", { fill: css("--pos"), "font-size": 12 });   // P11: the share line's own scale
  const last = cov.share.length - 1;
  txt(F.g, F.x(cov.fy[last]) - 4, y2(cov.share[last]) - 8, cov.share[last].toFixed(0) + "%", { fill: css("--pos"), "font-size": 12, "text-anchor": "end" });
}
