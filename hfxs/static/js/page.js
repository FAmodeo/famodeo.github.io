/* CC Opus 5.5 — visit counts on the public page (D31; the receiver is ops/visitors). One message when the page opens and
   one, cumulative, each time it is hidden or closed: the page the visitor came from and the link's ?s= tag, the browser's
   languages, time zone and screen, the chapters reached, the links and buttons used, the §4 events opened, the deepest
   point scrolled, and the seconds of active reading (page in view, input in the last minute). No cookies and nothing
   stored in the browser: the code of a page load lives in memory only. The public build alone loads this file. */
(function () {
  if (location.hostname !== "famodeo.github.io" || navigator.webdriver || !navigator.sendBeacon) return;
  const END = "https://hfxs-page.pages.dev/p";
  const pid = crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
  const send = (m) => { try { navigator.sendBeacon(END, JSON.stringify(Object.assign({ pid }, m))); } catch (e) {} };

  function start() {
    const q = new URLSearchParams(location.search);
    let ref = "";
    try { if (document.referrer) { const u = new URL(document.referrer); if (u.hostname !== location.hostname) ref = u.origin + u.pathname; } } catch (e) {}
    send({ k: "v", ref, tag: q.get("s") || q.get("utm_source") || "", path: location.pathname + location.hash,
      langs: (navigator.languages || [navigator.language]).slice(0, 4).join(","),
      btz: (Intl.DateTimeFormat().resolvedOptions().timeZone) || "", scr: screen.width + "x" + screen.height,
      vp: innerWidth + "x" + innerHeight, dpr: window.devicePixelRatio || 1,
      dark: matchMedia("(prefers-color-scheme: dark)").matches ? 1 : 0, touch: navigator.maxTouchPoints > 0 ? 1 : 0 });

    let active = 0, depth = 0, input = Date.now();
    const seen = [], used = [];
    const note = (s) => { s = (s || "").replace(/\s+/g, " ").trim().slice(0, 50); if (s && used.length < 60 && used[used.length - 1] !== s) used.push(s); };
    ["scroll", "pointerdown", "pointermove", "keydown", "wheel", "touchstart"].forEach((t) => addEventListener(t, () => { input = Date.now(); }, { passive: true }));
    setInterval(() => { if (document.visibilityState === "visible" && Date.now() - input < 60000) active += 5; }, 5000);
    addEventListener("scroll", () => { const h = document.documentElement.scrollHeight;
      if (h) depth = Math.max(depth, Math.min(100, Math.round(100 * (scrollY + innerHeight) / h))); }, { passive: true });
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting && !seen.includes(e.target.id)) seen.push(e.target.id); }), { threshold: 0.25 });
    document.querySelectorAll("section.ch[id]").forEach((s) => io.observe(s));
    document.addEventListener("click", (e) => {
      const el = e.target.closest("a, button, summary");
      if (!el) return;
      const href = el.tagName === "A" ? el.getAttribute("href") || "" : "";
      note(el.tagName === "A" ? (href.startsWith("#") ? href : "link:" + el.href) : (el.id ? "#" + el.id + ":" : "") + el.textContent);
    }, true);
    const body = document.getElementById("drawer-body"), drawer = document.getElementById("drawer");
    if (body) new MutationObserver(() => { if (drawer.classList.contains("open") || body.textContent) { const b = body.querySelector(".badge"); if (b) note("event:" + b.textContent); } })
      .observe(body, { childList: true });
    const end = () => send({ k: "e", act: active, depth, ch: seen.join(","), used: used.join("|") });
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") end(); });
    addEventListener("pagehide", end);
  }
  if (document.prerendering) document.addEventListener("prerenderingchange", start, { once: true }); else start();
})();
