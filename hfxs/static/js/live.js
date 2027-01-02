/* CC Opus 5.5 — Today (live preview, D6): a session read as the radar reads it; the month so far read as the series reads it. */
window.HFXSLive = (() => {
  const $ = (id) => document.getElementById(id);
  const STATIC = document.body.dataset.static === "yes";      // the GitHub Pages build: data/live.json, rewritten at each start of the publish job (ops/clock)
  let L = null, ctx = null, sc = null, sel = null;
  const EPOCH = Date.UTC(1960, 0, 1);
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const nice = (iso) => { const d = new Date(iso + "T12:00:00Z"); return `${WD[d.getUTCDay()]} ${d.getUTCDate()} ${H.MON[d.getUTCMonth()]}`; };

  const slopeToo = (s) => Math.abs(s.t_gamma) >= s.crit1;      // D36: filled when the slope passes its 1% bar too, outlined when only the defense news does
  function verdict(s) {
    const { fmt } = H, up = s.news > 0, slopeSig = slopeToo(s);
    const tb = `<i>t</i> ${H.tf(s.t_news)}; bar ${s.crit1.toFixed(2)}`;
    if (!s.beyond) return { head: "No defense news detected", cls: "none",
      line: slopeSig ? `Returns line up with reliance (slope <i>t</i> ${H.tf(s.t_gamma)}), but the defense news, ${fmt(s.news, 2)}%, is inside the bar (${tb}).`
                     : `Returns do not line up with reliance: the defense news, ${fmt(s.news, 2)}%, is inside the bar (${tb}).` };
    let line = `A contractor selling only to the Pentagon returned <b class="num">${fmt(s.news, 2)}%</b> net of its factors (${tb}).`;
    if (!slopeSig) line += ` The slope on reliance is inside the bar (<i>t</i> ${H.tf(s.t_gamma)}).`;
    return { head: up ? "Defense news: higher expected defense spending" : "Defense news: lower expected defense spending", cls: (up ? "pos" : "neg") + (slopeSig ? " full" : " open"), line };
  }
  function monthText(m) {
    if (!m || !m.reading) return "";
    const r = m.reading, { fmt } = H, [y, mo] = m.month.split("-").map(Number), name = MONTHS[mo - 1];
    const done = m.month < L.now.slice(0, 7);                      // a completed month (first day of the next, before Run)
    const head = done ? `<b>${name}</b> · ${m.sessions} sessions` : `<b>${name} so far</b> · ${m.sessions} session${m.sessions === 1 ? "" : "s"}${m.includes_today ? ", today included" : ""}`;
    const would = done ? "The series records" : "If the month ended today:";
    const body = { 0: `${done ? "The series records no shock" : "No shock so far"} (slope <i>t</i> ${H.tf(r.t_gamma)}; bar ${r.crit.toFixed(2)}).`,
      1: `${would} a shock of <b class="num">${fmt(r.value, 1)}%</b>, the slope.`,
      2: `${would} a shock of <b class="num">${fmt(r.value, 1)}%</b>, slope plus intercept.`,
      3: `Slope and intercept are significant, their sum is not: ${done ? "no shock" : "no shock so far"}.` }[r.code];
    const few = !done && m.sessions < 4 ? " Early in the month: the reading can still change." : "";
    const out = r.dropped && r.dropped.length ? ` Screened out: ${r.dropped.join(", ")}.` : "";
    return `<p class="note" style="color:var(--ink)">${head}</p><p class="note">${body}${few}${out}</p>`;
  }
  function header(s, isToday) {
    if (isToday) return L.state === "open" ? `Today · ${s.as_of || ""} ET · market open` : `Today · closed at ${L.close_et} ET`;
    return `Session of ${nice(s.date)}`;
  }
  function show(s, isToday) {
    sel = s.date;
    const S = { mode: "day", date: s.date, n: s.n, alpha: s.alpha, gamma: s.gamma, t_alpha: s.t_alpha, t_gamma: s.t_gamma, t_news: s.t_news, crit1: s.crit1, beyond: s.beyond, points: s.points,
                named: L.largest, stamp: isToday ? (L.state === "open" ? `Today, ${s.as_of || ""} ET` : `Today, ${nice(s.date)} ${s.date.slice(0, 4)}`) : `${nice(s.date)} ${s.date.slice(0, 4)}` };
    sc.render(S);
    const v = verdict(s);
    const extra = [s.flags && s.flags.length ? `flagged (corporate action or a move above 25%): ${s.flags.join(", ")}` : "",
      s.missing && s.missing.length ? `no price yet: ${s.missing.join(", ")}` : "", s.split].filter(Boolean).join(" · ");      // split: D35
    const scr = [s.t_news_screened != null ? `<i>t</i> ${H.tf(s.t_news_screened)}` : "",          // D22: screened sample, one label
      s.t_loo_min != null ? `leave-one-out min slope <i>t</i> ${H.tf(s.t_loo_min)} (${s.loo_ticker})` : ""].filter(Boolean).join(", ");
    const det = `<details style="margin-top:6px"><summary class="note" style="cursor:pointer">Details</summary><p class="note num" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">slope ${H.fmt(s.gamma, 2)} (<i>t</i> ${H.tf(s.t_gamma)}) · intercept ${H.fmt(s.alpha, 2)} (<i>t</i> ${H.tf(s.t_alpha)}) · <i>N</i> ${s.n}` +
      (scr ? ` · after the 5-SD screen${s.dropped && s.dropped.length ? " (" + s.dropped.join(", ") + " out)" : ""}: ${scr}` : "") + `</p>` +
      (extra ? `<p class="note">${extra}</p>` : "") + `</details>`;
    $("today-readout").innerHTML = `<p><span class="note">${header(s, isToday)}</span> <span class="pill ${v.cls}">${v.head}</span></p><p>${v.line}</p>${det}`;
    drawRecent();
    document.querySelectorAll("#today-tabs .chip").forEach((b) => b.classList.toggle("on", b.dataset.k === (isToday ? "today" : s.date)));
  }
  function drawRecent() {
    const { el, clear, txt, css, lin } = H, svg = $("recent"); clear(svg);
    const Z = H.fit(svg, 760, 110, 110), R = L.recent, box = { l: Z.narrow ? 24 : 46, r: Z.W - (Z.narrow ? 6 : 25), t: 14, b: 80 }, n = R.length;
    const all = R.map((s) => s.t_news).concat(L.today ? [L.today.t_news] : []);
    const m = Math.max(4, ...all.map(Math.abs)) * 1.1, y = lin(-m, m, box.b, box.t), w = (box.r - box.l) / (n + (L.today ? 1 : 0));
    const items = R.map((s) => [s, false]).concat(L.today ? [[L.today, true]] : []);
    const crit = R[R.length - 1].crit1;
    for (const s of [1, -1]) el("line", { x1: box.l, x2: box.r, y1: y(s * crit), y2: y(s * crit), stroke: css("--ink"), opacity: 0.45, "stroke-dasharray": "1.5 3" }, svg);
    el("line", { x1: box.l, x2: box.r, y1: y(0), y2: y(0), class: "zero" }, svg);
    items.forEach(([s, isT], i) => {
      const x = box.l + w * (i + 0.5), c = s.t_news > 0 ? "--pos" : "--neg", col = css(s.beyond ? c : "--quiet"), o = s.beyond && !slopeToo(s) ? 0.8 : 0;   // o: outlined, half the stroke
      const r = el("rect", { x: x - w * 0.32 + o, width: w * 0.64 - 2 * o, y: Math.min(y(0), y(s.t_news)) + o, height: Math.max(0, Math.abs(y(s.t_news) - y(0)) - 2 * o), fill: o ? css(c + "-soft") : col,
        stroke: o ? col : null, "stroke-width": o ? 2 * o : null, opacity: s.date === sel ? 1 : 0.65, rx: 1.5, style: "cursor:pointer" }, svg);
      const ti = el("title", {}, r); ti.textContent = `${nice(s.date)}${isT ? " (today)" : ""}: t = ${H.tf(s.t_news)}; slope t = ${H.tf(s.t_gamma)}`;
      r.addEventListener("click", () => show(s, isT));
      if (isT || (i % (Z.narrow ? 10 : 5) === 0 && i < n - 2) || (i === n - 1 && !L.today)) txt(svg, x, box.b + 16, isT ? "today" : nice(s.date).split(" ").slice(1).join(" "), { "text-anchor": "middle", class: "subt", "font-size": 11 });
    });
    txt(svg, box.l - 6, box.t + 4, "t", { "text-anchor": "end", class: "subt", "font-size": 11, "font-style": "italic" });
  }
  function render() {
    const tabs = $("today-tabs"); tabs.innerHTML = "";
    const mk = (k, label, fn) => { const b = document.createElement("button"); b.className = "chip"; b.dataset.k = k; b.textContent = label; b.onclick = fn; tabs.appendChild(b); };
    const last = L.recent[L.recent.length - 1];
    if (L.today) mk("today", "Today", () => show(L.today, true));
    mk(last.date, L.today ? `Previous session, ${nice(last.date)}` : `Latest session, ${nice(last.date)}`, () => show(last, false));
    $("month-card").innerHTML = monthText(L.month);
    const w = L.window, fyN = L.fy;
    if ($("live-window")) $("live-window").textContent = `${w[0]}–${String(w[2]).slice(2)}`;
    const hb = L.status && L.status.checked_at ? (Date.now() - Date.parse(L.status.checked_at)) / 36e5 : 99;
    $("today-caveat").innerHTML = `${L.n_members} contractors of fiscal ${fyN} · reliance FY${w[0]}–${w[2]} · Yahoo Finance prices` +
      `${L.today && L.today.as_of ? " as of " + L.today.as_of + " ET" : ""}. Preview, outside the paper's sample.` +
      (L.public ? (L.today_error ? " Today's prices are unavailable right now; the card shows the latest session." : "") :
      (L.status && L.status.ok === false ? ` <b style="color:var(--pos)">Live data stale since ${L.status.last_good}: ${L.status.reason}</b>` : "") +
      (hb > 3 ? ` <b style="color:var(--pos)">The daily job last checked in ${hb >= 99 ? "never" : Math.round(hb) + " hours ago"}: is it installed?</b>` : "") +
      (L.status && L.status.update_due ? ` <b>Inputs update due.</b>` : "") +
      (L.today_error ? ` Today's card unavailable: ${L.today_error}; showing the latest session.` : "")) +
      (L.fy_note ? ` ${L.fy_note}.` : "") + (!L.today && !L.today_error && L.state !== "open" ? " The market is closed: the card shows the latest completed session." : "") +
      (STATIC && L.now ? ` Updated after each session's close; last update ${nice(L.now.slice(0, 10))}, ${L.now.slice(11, 16)} ET.` : "");
    show(L.today || last, !!L.today);
    if (ctx && ctx.radar) ctx.radar.setTail(L.tail);
  }
  async function load(intraday) {
    $("run-live").disabled = true; $("run-live").textContent = STATIC ? "Refreshing…" : intraday ? "Running…" : "Loading…";
    try {
      L = await H.get(STATIC ? `data/live.json?t=${Date.now()}` : `/api/live?intraday=${intraday ? 1 : 0}`);   // GitHub Pages: the engine's latest reading
      if (!L.ok) { $("today-readout").textContent = L.reason || "Live data unavailable."; return; }
      render();
    } catch (e) { $("today-readout").textContent = "Live data unavailable: " + e.message; }
    finally {
      const off = window.HFXS_OFFLINE;
      $("run-live").disabled = !!off;
      $("run-live").textContent = off && L ? `Offline copy: readings through ${nice(L.last_final)} (exported ${off.exported})` : STATIC ? "Refresh" : "Run today's regression";
    }
  }
  return {
    init(c) { ctx = c; sc = new Scatter($("today-scatter")); $("run-live").onclick = () => load(true); window.addEventListener("themechange", () => L && render()); load(false); },
    pick(iso) {
      if (!L) return; const s = L.recent.find((x) => x.date === iso);
      if (s) { show(s, false); return; }
      const T = L.tail, i = T.d.findIndex((d) => new Date(EPOCH + d * 864e5).toISOString().slice(0, 10) === iso); if (i < 0) return;
      show({ date: iso, n: T.n[i], alpha: T.a[i], gamma: T.g[i], news: T.a[i] + T.g[i], t_alpha: T.ta[i], t_gamma: T.tg[i], t_news: T.t[i], crit1: T.c[i], beyond: !!T.b[i], flags: T.flags[i] }, false);
    },
  };
})();
