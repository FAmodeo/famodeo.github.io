/* CC Opus 5.5 — comments on the page (D21). Press "Comment" (or the c key), drag a box over anything, type, save.
   Local page: threads live on the server (DATA_DIR/review), Claude answers there, "Send to Claude" wakes the session.
   Offline copy: threads live in this browser (localStorage); "Download comments" saves them as a .json to send back. */
window.HFXSReview = (() => {
  const $ = (id) => document.getElementById(id);
  const VERSION = document.body.dataset.version || "";
  let threads = [], mode = false, showClosed = false, backend = null, author = "FA", listening = false,
    hint = "Saved. No Claude session is listening: send any message in the chat and your comments go with it.";

  const server = {
    name: "server",
    async load() { const j = await H.get("/api/review"); listening = j.listening; if (j.author) author = j.author; hint = j.hint || hint; return j.threads; },
    async post(b) { const r = await fetch("/api/review", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) }); return r.json(); },
  };
  const local = {
    name: "local", key: "hfxs-review",
    read() { try { return JSON.parse(localStorage.getItem(this.key)) || { next: 1, threads: [] }; } catch (e) { return { next: 1, threads: [] }; } },
    write(d) { localStorage.setItem(this.key, JSON.stringify(d)); },
    async load() { return this.read().threads; },
    async post(b) {
      const d = this.read(), at = new Date().toISOString();
      if (b.act === "add") d.threads.push({ id: d.next++, author: b.author, created: at, version: b.version, chapter: b.chapter, anchor: b.anchor,
        snippet: b.snippet, state: b.state, status: "open", messages: [{ who: b.author, at, text: b.text }] });
      else { const t = d.threads.find((x) => x.id === b.id);
        if (b.act === "reply") { t.messages.push({ who: b.who, at, text: b.text }); t.status = "open"; }
        else t.status = { accept: "accepted", withdraw: "withdrawn", reopen: "open" }[b.act]; }
      this.write(d); return { ok: true };
    },
  };

  // ---- where a box sits, and what it covers
  const sections = () => [...document.querySelectorAll(".hero, section.ch")];
  const secName = (el) => el.id || "hero";
  const docRect = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height }; };
  function sectionAt(y) { let best = sections()[0]; for (const s of sections()) if (docRect(s).y <= y) best = s; return best; }
  function snippetIn(box) {
    const out = [], seen = new Set(), w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const n = w.currentNode, s = n.textContent.replace(/\s+/g, " ").trim();
      if (!s || n.parentElement.closest("#cm-panel, #cm-pop, #cm-pins, script, style")) continue;
      const rg = document.createRange(); rg.selectNodeContents(n); const r = rg.getBoundingClientRect();
      const x = r.left + scrollX, y = r.top + scrollY;
      if (r.width && x < box.x + box.w && x + r.width > box.x && y < box.y + box.h && y + r.height > box.y && !seen.has(s)) { seen.add(s); out.push(s); }
    }
    const cv = $("radar"), R = window.HFXSRadar;
    if (cv && R && R.box) {           // the radar is a canvas: name the dates the box spans
      const c = docRect(cv);
      if (box.x < c.x + c.w && box.x + box.w > c.x && box.y < c.y + c.h && box.y + box.h > c.y) {
        const d = (px) => R.iso(Math.round(R.xinv(Math.max(R.box.l, Math.min(R.box.r, px - c.x)))));
        out.unshift(`[radar ${d(box.x)} to ${d(box.x + box.w)}]`);
      }
    }
    return out.join(" | ").slice(0, 400);
  }
  function pageState() {
    const on = (sel) => { const b = document.querySelector(sel); return b ? b.textContent.trim() : ""; };
    const dr = $("drawer").classList.contains("open") ? ($("drawer-body").querySelector("h3") || {}).textContent : "";
    return { theme: document.documentElement.dataset.theme, width: innerWidth, day: on("[data-step].on, #day-chips .chip.on") || $("day-input").value,
             today_tab: on("#today-tabs .chip.on"), event_open: dr || "" };
  }

  // ---- drawing a box
  function startMode(v) {
    mode = v; document.body.classList.toggle("cm-on", v); $("cm-toggle").classList.toggle("on", v);
    $("cm-overlay").style.height = document.documentElement.scrollHeight + "px";
    $("cm-hint").hidden = !v;
  }
  function wireOverlay() {
    const ov = $("cm-overlay"), sel = $("cm-sel"); let s = null;
    ov.addEventListener("mousedown", (e) => { s = { x: e.pageX, y: e.pageY }; Object.assign(sel.style, { left: s.x + "px", top: s.y + "px", width: "0px", height: "0px", display: "block" }); });
    ov.addEventListener("mousemove", (e) => { if (!s) return; const x = Math.min(s.x, e.pageX), y = Math.min(s.y, e.pageY);
      Object.assign(sel.style, { left: x + "px", top: y + "px", width: Math.abs(e.pageX - s.x) + "px", height: Math.abs(e.pageY - s.y) + "px" }); });
    ov.addEventListener("mouseup", (e) => {
      if (!s) return; const box = { x: Math.min(s.x, e.pageX), y: Math.min(s.y, e.pageY), w: Math.max(12, Math.abs(e.pageX - s.x)), h: Math.max(12, Math.abs(e.pageY - s.y)) }; s = null;
      startMode(false); composer(box);
    });
  }
  function composer(box) {
    const sec = sectionAt(box.y + box.h / 2), r = docRect(sec);
    const anchor = { section: secName(sec), rx: (box.x - r.x) / r.w, ry: box.y - r.y, rw: box.w / r.w, rh: box.h };
    const snippet = snippetIn(box), state = pageState();
    popAt(box.x + box.w, box.y, `<p class="note"><b>New comment</b> · ${secName(sec)}</p>${snippet ? `<p class="note cm-snip">“${esc(snippet)}”</p>` : ""}
      <textarea id="cm-text" rows="4" placeholder="Your comment"></textarea>
      <div class="actions"><button class="btn primary" id="cm-save">Save</button><button class="btn" id="cm-cancel">Cancel</button></div>`);
    $("cm-text").focus();
    $("cm-cancel").onclick = () => { closePop(); $("cm-sel").style.display = "none"; };
    $("cm-save").onclick = async () => {
      const text = $("cm-text").value.trim(); if (!text) return;
      await backend.post({ act: "add", author, text, chapter: secName(sec), anchor, snippet, state, version: VERSION });
      $("cm-sel").style.display = "none"; closePop(); await refresh();
    };
  }

  // ---- pins, threads, panel
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const isOpen = (t) => t.status === "open" || t.status === "answered" || t.status === "proposed";
  // proposals (D25): Claude's numbered changes, each previewed in place, decided with Accept or Reject
  const isProp = (t) => t.kind === "proposal", num = (l) => parseInt(String(l).replace(/\D/g, ""), 10) || 0;
  const props = () => threads.filter(isProp).sort((a, b) => num(a.label) - num(b.label) || String(a.label).localeCompare(String(b.label)));
  const undecided = (t) => t.status === "proposed" || t.status === "open" || t.status === "answered";
  let preview = null;
  function unpreview() { if (!preview) return; for (const r of preview) { r.el.innerHTML = r.html; r.el.classList.remove("cm-previewing"); if (r.d) r.d.open = false; } preview = null; }
  function showPreview(t) {
    unpreview(); preview = [];
    for (const v of t.preview || []) {
      const el = document.querySelector(v.sel); if (!el) continue;
      const d = el.closest("details"), shut = d && !d.open;
      preview.push({ el, html: el.innerHTML, d: shut ? d : null }); if (shut) d.open = true;
      el.innerHTML = v.html != null ? v.html : el.innerHTML.split(v.find).join(v.repl); el.classList.add("cm-previewing");
    }
  }
  function propThread(t, p) {
    const P = props().filter(undecided), k = P.findIndex((x) => x.id === t.id) + 1, left = P.length, decided = !undecided(t);   // counts run over pending proposals
    const lab = { proposed: "your call", accepted: "accepted", rejected: "rejected", open: "your comment, waiting for Claude", answered: "Claude answered" }[t.status] || t.status;
    const msgs = t.messages.slice(1).map((m) => `<p class="cm-msg ${m.who === "Claude" ? "claude" : ""}"><b>${esc(m.who)}</b> ${esc(m.text)}</p>`).join("");
    popAt(p.x, p.y, `<p class="note"><b>${esc(t.label)}</b>${k ? ` · ${k} of ${P.length}` : ""} · ${esc(t.where)} · ${lab}</p>
      <p class="cm-msg"><b>Now</b> ${esc(t.now)}</p><p class="cm-msg"><b>Proposed</b> ${t.proposed_html || esc(t.proposed)}</p>
      <p class="note">${esc(t.why)}</p>${(t.preview || []).length ? `<p class="note"><i>The dashed box on the page shows it applied.</i></p>` : ""}${msgs}
      <textarea id="cm-text" rows="2" placeholder="Comment (optional)"></textarea>
      <div class="actions">${decided ? `<button class="btn" id="cm-undo">Undo</button>` : `<button class="btn primary" id="cm-acc">Accept</button><button class="btn" id="cm-rej">Reject</button>`}
      <button class="btn" id="cm-reply">Comment</button><button class="btn" id="cm-next">Next ›</button><button class="btn" id="cm-close">Close</button></div>
      <p class="note">${left} still to decide</p>`);
    showPreview(t);
    const pv = preview && preview[0] && preview[0].el;               // the box sits under the changed text, which stays in view
    if (pv) { const r = docRect(pv), P2 = $("cm-pop"); P2.style.top = r.y + r.h + 14 + "px"; P2.style.left = Math.max(8, Math.min(r.x, scrollX + innerWidth - 380)) + "px";
      if (r.y < scrollY + 70 || r.y + r.h + 330 > scrollY + innerHeight) scrollTo({ top: Math.max(0, r.y - 110) }); }
    const go = (act, extra = {}) => backend.post(Object.assign({ act, id: t.id, who: author }, extra));
    const done = async () => { closePop(); await refresh(); };
    if ($("cm-acc")) $("cm-acc").onclick = async () => { await go("accept"); await done(); openNext(t); };
    if ($("cm-rej")) $("cm-rej").onclick = async () => { await go("reject"); await done(); openNext(t); };
    if ($("cm-undo")) $("cm-undo").onclick = async () => { await go("reopen"); await done(); };
    $("cm-reply").onclick = async () => { const x = $("cm-text").value.trim(); if (x) { await go("reply", { text: x }); await done(); } };
    $("cm-next").onclick = () => { closePop(); openNext(t); };
    $("cm-close").onclick = closePop;
  }
  function openNext(after) {
    const P = props(); if (!P.length) return;
    const i = after ? P.findIndex((x) => x.id === after.id) : -1, order = P.slice(i + 1).concat(P.slice(0, i + 1));
    const t = order.find(undecided);
    if (!t) { toast("Every proposal has your verdict: press Send to Claude."); return; }
    const p = pinXY(t); scrollTo({ top: Math.max(0, p.y - 220) }); setTimeout(() => thread(t, pinXY(t)), 120);
  }
  function pinXY(t) {
    const sec = document.getElementById(t.anchor.section) || document.querySelector(".hero"); if (!sec) return null;
    const r = docRect(sec); return { x: r.x + (t.anchor.rx + t.anchor.rw) * r.w, y: r.y + t.anchor.ry };
  }
  function drawPins() {
    const L = $("cm-pins"); L.innerHTML = "";
    for (const t of threads) {
      if (!showClosed && !isOpen(t)) continue;                  // closed items disappear (FA, 2026-12-20)
      const p = pinXY(t); if (!p) continue;
      const b = document.createElement("button"); b.className = "cm-pin " + (isProp(t) ? "proposal " : "") + t.status; b.textContent = isProp(t) ? t.label : t.id;
      b.title = isProp(t) ? `${t.label}: ${t.where}` : `${t.author}: ${t.messages[0].text.slice(0, 80)}`; Object.assign(b.style, { left: p.x - 11 + "px", top: p.y - 11 + "px" });
      b.onclick = () => thread(t, p); L.appendChild(b);
    }
    const P = props(), nDec = P.filter(undecided).length;
    const nOpen = threads.filter((t) => !isProp(t) && t.status === "open").length, nAns = threads.filter((t) => !isProp(t) && t.status === "answered").length;
    $("cm-count").textContent = (nDec ? `${nDec} proposal${nDec === 1 ? "" : "s"} to decide · ` : "") + `${nOpen} open · ${nAns} answered`;
    $("cm-list").innerHTML = P.filter((t) => showClosed || undecided(t)).map((t) => `<li class="prop ${t.status}" data-id="${t.id}"><b>${esc(t.label)}</b> ${esc(t.where)} · ${{ proposed: "to decide", answered: "to decide", open: "waiting for Claude" }[t.status] || esc(t.status)}</li>`).join("") +
      (threads.filter((t) => !isProp(t) && (showClosed || isOpen(t))).map((t) =>
      `<li class="${t.status}" data-id="${t.id}"><b>#${t.id}</b> ${esc(t.chapter)} · ${esc(t.messages[t.messages.length - 1].who)}: ${esc(t.messages[t.messages.length - 1].text.slice(0, 70))}</li>`).join("") || (P.length ? "" : `<li class="note">No comments yet. Press Comment, then drag a box.</li>`));
    if (P.length && !$("cm-review")) { const b = document.createElement("button"); b.className = "btn"; b.id = "cm-review"; b.textContent = "Review proposals"; b.onclick = () => openNext(null); $("cm-send").before(b); }
    if ($("cm-review")) $("cm-review").hidden = !nDec;
    $("cm-list").querySelectorAll("li[data-id]").forEach((li) => li.onclick = () => { const t = threads.find((x) => x.id == li.dataset.id), p = pinXY(t); scrollTo({ top: p.y - 160 }); thread(t, p); });
    if (backend.name === "server") $("cm-send").innerHTML = `Send to Claude${listening ? " <span class='cm-dot'></span>" : ""}`;
  }
  function thread(t, p) {
    if (isProp(t)) return propThread(t, p);
    const msgs = t.messages.map((m) => `<p class="cm-msg ${m.who === "Claude" ? "claude" : ""}"><b>${esc(m.who)}</b> ${esc(m.text)}</p>`).join("");
    const label = { open: "waiting for Claude", answered: "answered: reply or accept", accepted: "accepted", withdrawn: "withdrawn", resolved: "closed" }[t.status];
    popAt(p.x, p.y, `<p class="note"><b>#${t.id}</b> · ${esc(t.chapter)} · ${label}</p>${t.snippet ? `<p class="note cm-snip">“${esc(t.snippet)}”</p>` : ""}${msgs}
      <textarea id="cm-text" rows="3" placeholder="Reply"></textarea>
      <div class="actions"><button class="btn primary" id="cm-reply">Reply</button>${t.status === "answered" ? `<button class="btn" id="cm-accept">Accept</button>` : ""}
      ${isOpen(t) ? `<button class="btn" id="cm-withdraw">Withdraw</button>` : `<button class="btn" id="cm-reopen">Reopen</button>`}<button class="btn" id="cm-close">Close</button></div>`);
    const go = async (act, extra = {}) => { await backend.post(Object.assign({ act, id: t.id, who: author }, extra)); closePop(); await refresh(); };
    $("cm-reply").onclick = () => { const x = $("cm-text").value.trim(); if (x) go("reply", { text: x }); };
    if ($("cm-accept")) $("cm-accept").onclick = () => go("accept");
    if ($("cm-withdraw")) $("cm-withdraw").onclick = () => go("withdraw");
    if ($("cm-reopen")) $("cm-reopen").onclick = () => go("reopen");
    $("cm-close").onclick = closePop;
  }
  function popAt(x, y, html) {
    const P = $("cm-pop"); P.innerHTML = html; P.hidden = false;
    P.style.left = Math.max(8, Math.min(x + 12, scrollX + innerWidth - 380)) + "px"; P.style.top = Math.max(scrollY + 64, y) + "px";
  }
  function closePop() { unpreview(); $("cm-pop").hidden = true; }
  async function refresh() { threads = await backend.load(); drawPins(); }

  async function init() {
    if (document.body.dataset.private !== "yes" && !window.HFXS_OFFLINE) return;   // public build: no comment layer, no 404
    try { await server.load(); backend = server; }
    catch (e) {
      if (!window.HFXS_OFFLINE) return;               // public build: no comments
      backend = local; author = localStorage.getItem("hfxs-review-author") || "";
      $("cm-send").textContent = "Download comments";
    }
    $("cm-toggle").hidden = false; $("cm-panel").hidden = false;
    $("cm-toggle").onclick = () => {
      if (backend === local && !author) { author = (prompt("Your initials, to sign the comments:", "EB") || "EB").trim(); localStorage.setItem("hfxs-review-author", author); }
      startMode(!mode);
    };
    document.addEventListener("keydown", (e) => {
      if (e.target.closest("input, textarea")) return;
      if (e.key === "c" && !e.metaKey && !e.ctrlKey && !e.altKey) $("cm-toggle").onclick(); if (e.key === "Escape") { startMode(false); closePop(); }
    });
    $("cm-closed").onchange = (e) => { showClosed = e.target.checked; drawPins(); };
    $("cm-min").onclick = () => $("cm-panel").classList.toggle("min");
    $("cm-send").onclick = async () => {
      if (backend === local) {
        const d = local.read(), a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([JSON.stringify(d, null, 1)], { type: "application/json" }));
        a.download = `hfxs_dashboard_comments_${author || "EB"}_${new Date().toISOString().slice(0, 10)}.json`; a.click(); return;
      }
      const r = await backend.post({ act: "send" }); listening = r.listening;
      toast(r.listening ? `Sent to Claude: ${r.unread} comment${r.unread === 1 ? "" : "s"} to answer.` : hint);
    };
    wireOverlay();
    await refresh();
    new ResizeObserver(() => drawPins()).observe(document.body);
    setInterval(() => backend === server && refresh(), 20000);    // Claude's answers appear without a reload
  }
  function toast(s) { const T = $("cm-toast"); T.textContent = s; T.hidden = false; clearTimeout(T._t); T._t = setTimeout(() => (T.hidden = true), 6000); }
  return { init };
})();
