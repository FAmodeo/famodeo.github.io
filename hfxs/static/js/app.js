/* CC Opus 5.5 — page wiring: theme, navigation, data loading, chapters. */
(async function () {
  const $ = (id) => document.getElementById(id);
  const PRIVATE = document.body.dataset.private === "yes";
  const get = H.get;

  // ---- theme, menu, abstract, drawer
  const setTheme = (t) => { document.documentElement.dataset.theme = t; try { localStorage.setItem("hfxs-theme", t); } catch (e) {} $("theme").innerHTML = t === "dark" ? "&#9790;" : "&#9728;"; window.dispatchEvent(new Event("themechange")); };
  setTheme(document.documentElement.dataset.theme || "dark");
  $("theme").onclick = () => setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
  $("menu").onclick = () => { const o = $("links").classList.toggle("open"); $("menu").setAttribute("aria-expanded", o); };
  $("links").onclick = () => $("links").classList.remove("open");
  $("abs-btn").onclick = () => { const o = $("abstract").classList.toggle("open"); $("abs-btn").setAttribute("aria-expanded", o); };
  $("drawer-close").onclick = () => { $("drawer").classList.remove("open"); $("drawer").setAttribute("aria-hidden", "true"); };
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") $("drawer-close").onclick(); });
  const navObs = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) document.querySelectorAll(".links a").forEach((a) => a.classList.toggle("on", a.getAttribute("href") === "#" + e.target.id));
  }), { rootMargin: "-45% 0px -50% 0px" });
  ["idea", "today", "priced", "series", "effects", "method"].forEach((id) => navObs.observe($(id)));

  const [R, E, S, X] = await Promise.all(["radar", "events", "series", "effects"].map((k) => get(`${document.body.dataset.base ?? "/"}static/data/${k}.json?v=${encodeURIComponent(document.body.dataset.version)}`)));

  // ---- one day, one line
  const sc = new Scatter($("scatter"));
  const EPOCH = Date.UTC(1960, 0, 1), toDays = (iso) => Math.round((Date.parse(iso + "T00:00:00Z") - EPOCH) / 864e5);
  const idx = (iso) => { const d = toDays(iso), a = R.d; let lo = 0, hi = a.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < d) lo = m + 1; else hi = m; } return lo; };
  const isoOf = (i) => new Date(EPOCH + R.d[i] * 864e5).toISOString().slice(0, 10);
  async function showDay(iso) {
    const i = idx(iso), date = isoOf(i);
    const S0 = { mode: "day", date, n: R.n[i], alpha: R.a[i], gamma: R.g[i], t_alpha: R.ta[i], t_gamma: R.tg[i], t_news: R.t[i], crit1: R.c[i], beyond: !!R.b[i] };
    if (PRIVATE) { try { const P = await get(`/api/day/${date}`); S0.points = P.points; } catch (e) { /* public build: line only */ } }
    sc.render(S0); $("day-readout").innerHTML = dayReadout(S0);
    document.querySelectorAll("[data-step], #day-chips .chip").forEach((b) => b.classList.toggle("on", b.dataset.step === date || b.dataset.day === date));
    $("day-input").value = date;
  }
  function showToy() { sc.render(TOY); $("day-readout").innerHTML = dayReadout(TOY); document.querySelectorAll("[data-step], #day-chips .chip").forEach((b) => b.classList.toggle("on", b.dataset.step === "toy")); }
  // a quiet day: the December 1979 session before the invasion with the smallest |t|
  let qi = idx("1979-12-03"), q = qi; for (let i = qi; isoOf(i) < "1979-12-24"; i++) if (Math.abs(R.t[i]) < Math.abs(R.t[q])) q = i;
  document.querySelector('[data-step="quiet"]').dataset.step = isoOf(q);
  document.querySelectorAll("[data-step]").forEach((b) => b.onclick = () => (b.dataset.step === "toy" ? showToy() : showDay(b.dataset.step)));
  for (const L of R.labels) {
    const b = document.createElement("button"); b.className = "chip" + (L.sign < 0 ? " neg" : ""); b.dataset.day = isoOf(idx(new Date(EPOCH + L.d * 864e5).toISOString().slice(0, 10)));
    b.textContent = L.label.replace(/\n/g, " "); b.onclick = () => showDay(b.dataset.day); $("day-chips").appendChild(b);
  }
  $("day-input").onchange = (e) => { const v = e.target.value; if (v >= e.target.min && v <= e.target.max) showDay(v); };   // partial years ("0019-…") are skipped
  showToy();

  // ---- the radar
  const radar = new Radar($("radar"), R, {
    onPick: (iso, inPaper) => { if (inPaper) { showDay(iso); $("idea").scrollIntoView(); } else { window.HFXSLive && window.HFXSLive.pick(iso); $("today").scrollIntoView(); } },
    onDone: () => { $("replay").textContent = "Replay"; },
  });
  window.HFXSRadar = radar;
  radar.k = 0; radar.done = false; radar.draw(); radar.tally();
  let started = false;   // the sweep starts once the radar is in view, pauses off-screen
  const inView = () => { const b = $("radar").getBoundingClientRect(); return b.top < innerHeight * 0.9 && b.bottom > 40; };
  const tryStart = () => { if (!started && inView()) { started = true; radar.play(9); } };
  setTimeout(tryStart, 350); addEventListener("scroll", tryStart, { passive: true });
  new IntersectionObserver((es) => es.forEach((e) => { if (started && !userPaused) (e.isIntersecting ? radar.resume() : radar.pause()); }))
    .observe($("radar"));
  let userPaused = false;
  document.addEventListener("visibilitychange", () => { if (!started) return; if (document.hidden) radar.pause(); else if (!userPaused) radar.resume(); });
  $("replay").onclick = () => {
    if (radar.done) { userPaused = false; $("replay").textContent = "Pause"; radar.play(9); }
    else if (radar.playing) { userPaused = true; radar.pause(); $("replay").textContent = "Play"; }
    else { userPaused = false; started = true; radar.resume(); $("replay").textContent = "Pause"; }
  };

  // ---- §4-5
  const paint = () => { drawPriced(E, openEvent); drawSeries(S, E, R); drawEffects(X); drawCoverage(R.coverage); radar.draw(); if (sc.prev) sc.render(sc.prev); };
  paint();
  window.addEventListener("themechange", paint);
  let lastW = document.documentElement.clientWidth, rt = 0;   // P12: a rotated phone or a resized window redraws the charts at the new width
  addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { const w = document.documentElement.clientWidth;
    if (Math.abs(w - lastW) > 30) { lastW = w; window.dispatchEvent(new Event("themechange")); } }, 200); });

  // ---- live preview
  if (window.HFXSLive) window.HFXSLive.init({ radar, R });
  if (window.HFXSReview) window.HFXSReview.init();
})();
