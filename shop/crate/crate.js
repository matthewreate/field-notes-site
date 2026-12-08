/* The crate. Two ways in:
   - The shop page holds it open at the top, above the list: a <div data-crate> there
     (shop/build.py). The About page holds one open too, under its first line
     (pages/about.html; Matthew, 2026-12-07: "i want the record crate to not be hidden"). Its records pop up out of it when it comes into view, and it can't be
     put away. (Matthew, 2026-12-01: he wanted it "front and center somewhere", and the shop
     page, where the footer's Records link goes, rather than the homepage.)
   - On the About page his ink drawing of a record crate is a door: point at it and it
     wiggles, click it and the paper crate opens right there. Nothing announces it (his
     words: "a found item type of thing").

   Everything moves like stop motion: a few held frames at 10 a second, each a little off
   (hand-moved), the last one exact. Nothing tweens. Point at a record: it lifts and swings on a
   brass pin. Click: it comes off the pin and out to you, with a typed strip and a link to its
   page. Dig (button, arrow keys, sideways swipe): the front record drops into the crate, the
   rest shuffle forward, the next one comes up at the back.

   The records are shop/crate/crate.json and the cutouts shop/crate/img/, both written by
   scripts/shop_crate.py; on the About page the stylesheet and the records load only when the
   crate is opened. */
(() => {
  const ROOT = new URL("../../", document.currentScript.src);   // the site's root
  const FPS = 10;
  const VIS = 5;                                   // records you can see in the crate
  const STILL = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const HOVER = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const jit = (a) => (Math.random() * 2 - 1) * a;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  function rng(seed) {                             // the same little wobble every load
    let h = 2166136261;
    for (const c of String(seed)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
    return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; };
  }

  // ---- the shop page: open in place ----------------------------------------------
  function inPlace(host) {
    // keep its room while the records load, so the list below doesn't jump
    const W = Math.max(200, Math.min(host.clientWidth * 0.8, 420, (innerHeight - 160) / 1.56));
    host.style.minHeight = Math.round(W * 1.56 + 140) + "px";
    (async () => {
      try {
        const [recs] = await Promise.all([
          fetch(new URL("shop/crate/crate.json", ROOT)).then((r) => r.json()), css()]);
        if (!recs.length) { host.remove(); return; }
        const open = () => { host.style.minHeight = ""; mount(host, recs, null, { stay: true, say: host.dataset.say }); };
        if (!("IntersectionObserver" in window)) { open(); return; }
        const seen = new IntersectionObserver((es) => {
          if (es.some((e) => e.isIntersecting)) { seen.disconnect(); open(); }
        }, { threshold: 0.3 });
        seen.observe(host);
      } catch (e) {
        console.warn("crate:", e);
        host.remove();
      }
    })();
  }

  // ---- About: the door is his drawing ---------------------------------------------
  function doorway(drawing) {
  const door = document.createElement("button");
  door.type = "button";
  door.className = "crate-door";
  door.setAttribute("aria-expanded", "false");
  door.setAttribute("aria-label", "A crate of records, drawn by hand. Open it: some of these are for sale.");
  // inline, because crate.css only loads once it's opened: the drawing must look as it did
  Object.assign(door.style, { display: "block", padding: "0", margin: "0", border: "0", background: "none",
                              cursor: "pointer", lineHeight: "0", font: "inherit", color: "inherit" });
  drawing.replaceWith(door);
  door.appendChild(drawing);

  let wobbling = 0;
  function wobble() {
    if (STILL) return;
    const tok = ++wobbling;
    const frames = [-4, 3, -2, 1, 0];
    frames.forEach((r, i) => setTimeout(() => {
      if (tok !== wobbling) return;
      drawing.style.transform = r ? `rotate(${r}deg) translate(${jit(1)}px, ${jit(1)}px)` : "";
    }, i * 1000 / FPS));
  }
  if (HOVER) door.addEventListener("pointerenter", wobble);

  // The crate sits open on the page now (Matthew, 2026-12-07: "i want the record crate to not
  // be hidden"), so the drawing just wiggles and takes you to it.
  const spot = document.querySelector("[data-crate]");
  if (spot) {
    door.setAttribute("aria-label", "A crate of records, drawn by hand. Go to the open crate.");
    door.removeAttribute("aria-expanded");
    door.addEventListener("click", () => { wobble(); spot.scrollIntoView({ behavior: STILL ? "auto" : "smooth", block: "center" }); });
    return;
  }

  let crate = null, opening = false;
  door.addEventListener("click", async () => {
    if (opening) return;
    if (crate) { crate.close(); return; }
    opening = true;
    wobble();
    try {
      await css();
      const recs = await (await fetch(new URL("shop/crate/crate.json", ROOT))).json();
      if (!recs.length) return;
      const host = document.createElement("div");
      host.className = "crate-found";
      door.closest(".page").querySelector(":scope > div:not(.rail)").prepend(host);
      crate = mount(host, recs, () => {
        crate = null;
        door.setAttribute("aria-expanded", "false");
        door.focus({ preventScroll: true });
      });
      door.setAttribute("aria-expanded", "true");
    } catch (e) {
      console.warn("crate:", e);
    } finally {
      opening = false;
    }
  });
  }

  let cssLoaded = null;
  function css() {
    if (!cssLoaded) {
      cssLoaded = new Promise((res) => {
        const l = document.createElement("link");
        l.rel = "stylesheet";
        l.href = new URL("shop/crate/crate.css", ROOT);
        l.onload = l.onerror = () => res();
        document.head.appendChild(l);
      });
    }
    return cssLoaded;
  }

  // ---- the crate --------------------------------------------------------------
  // opts.stay: it lives on the page (the shop) and can't be put away. opts.say: its first line.
  function mount(host, RECS, onClosed, opts = {}) {
    const say = opts.say || "A few off my shelf, for sale. Pull one out.";
    host.innerHTML = `
      <p class="m crate-say">${say}</p>
      <div class="stage"><div class="floor" aria-hidden="true"></div><div class="inside" aria-hidden="true"></div>
        <div class="recs"></div><svg class="crate" aria-hidden="true"></svg></div>
      <p class="front" aria-live="polite"></p>
      <div class="dig"><button type="button" class="paper-btn back" aria-label="Flip back">&larr; Back</button>
        <button type="button" class="paper-btn fwd" aria-label="Dig forward">Dig &rarr;</button></div>
      ${opts.stay ? "" : `<p class="m crate-out"><a href="${new URL("shop/", ROOT)}">Every record, as a list</a> ·
        <button type="button" class="put-away">Put the crate away</button></p>`}`;
    const stage = host.querySelector(".stage");
    const recsLayer = stage.querySelector(".recs");
    const svg = stage.querySelector(".crate");
    const inside = stage.querySelector(".inside");
    const floor = stage.querySelector(".floor");
    const frontLine = host.querySelector(".front");

    // the pulled-out record's layers live on <body>, made once
    const scrim = once("crate-scrim", () => { const d = document.createElement("div"); d.hidden = true; return d; });
    const popLayer = once("crate-pop", () => { const d = document.createElement("div"); d.setAttribute("aria-hidden", "true"); return d; });
    const tag = once("crate-tag", () => {
      const d = document.createElement("div");
      d.setAttribute("role", "dialog");
      d.setAttribute("aria-modal", "true");
      d.setAttribute("aria-label", "Record");
      d.hidden = true;
      d.innerHTML = '<p class="who"></p><p class="what"></p><p class="meta"></p>' +
        '<p class="go"><a class="paper-btn see" href="#">See the record</a>' +
        '<button type="button" class="paper-btn put">Put it back</button></p>';
      return d;
    });

    const recs = RECS.map((r, i) => {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "rec";
      el.setAttribute("aria-label", `${r.artist}, ${r.title}, ${r.price}`);
      el.innerHTML = `<img src="${new URL(r.img, ROOT)}" alt="" draggable="false"><span class="brad"></span>`;
      recsLayer.appendChild(el);
      const R = rng(r.id);
      return { ...r, i, el, r0: (R() * 2 - 1) * 1.8, xo: (R() * 2 - 1) * 0.022, tok: 0 };
    });
    let order = recs.map((_, i) => i);
    const slotOf = (rec) => order.indexOf(rec.i);

    // ---- layout ----
    let L = {};
    function layout() {
      const sw = stage.clientWidth;
      const W = Math.max(200, Math.min(sw * 0.8, 420, (innerHeight - 160) / 1.56));
      const CW = W * 1.14, CH = W * 0.62;
      const top = W * 0.17, reveal = W * 0.32, step = W * 0.095;
      const rimY = top + reveal + (VIS - 1) * step;
      L = { sw, W, CW, CH, top, reveal, step, rimY, cx: sw / 2, cl: (sw - CW) / 2 };
      stage.style.height = rimY + CH + W * 0.07 + "px";
      recsLayer.style.clipPath =
        `polygon(-50% -50%, 150% -50%, 150% ${rimY + CH - 2}px, -50% ${rimY + CH - 2}px)`;
      Object.assign(inside.style, { left: L.cl + W * 0.02 + "px", top: rimY + W * 0.02 + "px",
                                    width: CW - W * 0.04 + "px", height: CH - W * 0.04 + "px" });
      Object.assign(floor.style, { left: L.cl - W * 0.06 + "px", top: rimY + CH - W * 0.05 + "px",
                                   width: CW + W * 0.12 + "px", height: W * 0.13 + "px" });
      for (const r of recs) r.el.style.width = r.el.style.height = W + "px";
      drawCrate();
    }

    // the crate: cut paper, every edge a scissor snip
    function drawCrate() {
      const { W, CW, CH, cl, rimY } = L;
      const R = rng("crate");
      const j = (a) => (R() * 2 - 1) * a * W;
      const P = (pts) => "M" + pts.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join("L") + "Z";
      const rr = (x, y, w, h, rad, wob) => {
        const pts = [];
        const corner = (cx, cy, a0) => {
          for (let k = 0; k <= 3; k++) {
            const a = (a0 + k * 30) * Math.PI / 180;
            pts.push([cx + Math.cos(a) * rad + j(wob), cy + Math.sin(a) * rad + j(wob)]);
          }
        };
        corner(x + w - rad, y + rad, 270);
        corner(x + w - rad, y + h - rad, 0);
        corner(x + rad, y + h - rad, 90);
        corner(x + rad, y + rad, 180);
        return P(pts);
      };
      let face = rr(0, 0, CW, CH, W * 0.035, 0.003);
      const rim = W * 0.13, pad = W * 0.055, bar = W * 0.036, cols = 7, rows = 3;
      const gw = CW - 2 * pad, gh = CH - rim - pad - W * 0.01;
      const hw = (gw - (cols - 1) * bar) / cols, hh = (gh - (rows - 1) * bar) / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = pad + c * (hw + bar), y = rim + r * (hh + bar);
          face += P([[x + j(.004), y + j(.004)], [x + hw + j(.004), y + j(.004)],
                     [x + hw + j(.004), y + hh + j(.004)], [x + j(.004), y + hh + j(.004)]]);
        }
      }
      const strip = P([[j(.002), j(.003)], [CW * .5, j(.004)], [CW + j(.002), j(.003)],
                       [CW + j(.002), rim - bar * .45 + j(.004)], [CW * .5, rim - bar * .4 + j(.006)],
                       [j(.002), rim - bar * .45 + j(.004)]]);
      const sw = W * 0.34, sh = W * 0.06, sx = (CW - sw) / 2, sy = W * 0.032;
      const slot = rr(sx, sy, sw, sh, sh / 2, 0.002);
      svg.setAttribute("viewBox", `0 0 ${CW} ${CH}`);
      Object.assign(svg.style, { left: cl + "px", top: rimY + "px", width: CW + "px", height: CH + "px" });
      svg.innerHTML = `
        <defs><filter id="crate-grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="3" seed="4" result="n"/>
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .5 -.12" result="speck"/>
          <feComposite in="speck" in2="SourceGraphic" operator="in" result="s2"/>
          <feComposite in="s2" in2="SourceGraphic" operator="over"/>
        </filter></defs>
        <path d="${face}" fill="var(--crate)" fill-rule="evenodd" filter="url(#crate-grain)"/>
        <path d="${strip}${slot}" fill="var(--crate-rim)" fill-rule="evenodd"
              style="filter:url(#crate-grain) drop-shadow(0 1.5px 1px rgba(40,25,15,.35))"/>`;
    }

    // ---- poses ----
    function pose(rec, slot) {
      const s = Math.min(slot, VIS - 1);
      const sc = 1 - 0.028 * s;
      return { X: L.cx - L.W * sc / 2 + rec.xo * L.W, Y: L.rimY - L.reveal - s * L.step, r: rec.r0, s: sc };
    }
    function put(rec, p, wobbly) {
      const k = 0.06 * L.W * (1 - p.s);             // the pin is the scale's origin
      const x = p.X - k + (wobbly ? jit(0.9) : 0);
      const y = p.Y - k + (wobbly ? jit(0.9) : 0);
      const r = p.r + (wobbly ? jit(0.35) : 0);
      rec.el.style.transform = `translate(${x}px, ${y}px) rotate(${r}deg) scale(${p.s})`;
    }
    function play(rec, frames, done) {
      const tok = ++rec.tok;
      if (STILL) { put(rec, frames[frames.length - 1], false); done && done(); return; }
      let i = 0;
      const tick = () => {
        if (rec.tok !== tok) return;
        put(rec, frames[i], i < frames.length - 1);
        if (++i < frames.length) setTimeout(tick, 1000 / FPS);
        else if (done) done();
      };
      tick();
    }
    const at = (p, o) => ({ ...p, ...o });
    function dress(rec, slot) {
      const hidden = slot >= VIS;
      rec.el.style.zIndex = String(100 - slot);
      rec.el.style.visibility = hidden ? "hidden" : "visible";
      rec.el.tabIndex = hidden ? -1 : 0;
      rec.el.style.setProperty("--dim", String(1 - 0.075 * Math.min(slot, VIS - 1)));
    }
    function rest() {
      order.forEach((ri, slot) => { const rec = recs[ri]; rec.tok++; dress(rec, slot); put(rec, pose(rec, slot), false); });
      const f = recs[order[0]];
      frontLine.textContent = `${f.artist}, ${f.title}`;
    }

    // ---- point at it: lift and swing on the pin ----
    let busy = false, opened = null, closed = false;
    function lift(rec) {
      if (busy || opened) return;
      const p = pose(rec, slotOf(rec));
      const up = L.W * 0.11;
      rec.el.classList.add("up");
      play(rec, [at(p, { Y: p.Y - up * .45, r: p.r - 1 }), at(p, { Y: p.Y - up * .85, r: p.r + 1.5 }),
                 at(p, { Y: p.Y - up, r: p.r - 5 }), at(p, { Y: p.Y - up, r: p.r + 3.4 }),
                 at(p, { Y: p.Y - up, r: p.r - 1.9 }), at(p, { Y: p.Y - up, r: p.r + .9 }),
                 at(p, { Y: p.Y - up, r: p.r })]);
    }
    function drop(rec) {
      if (busy || opened || !rec.el.classList.contains("up")) return;
      const p = pose(rec, slotOf(rec));
      play(rec, [at(p, { Y: p.Y - L.W * .05, r: p.r + .8 }), p], () => rec.el.classList.remove("up"));
    }

    // ---- click: off the pin and out to you ----
    function showFrames(img, frames, done) {
      let i = 0;
      const tick = () => {
        const f = frames[i], w = i === frames.length - 1 ? 0 : 1;
        img.style.transform = `translate(${f.x + jit(1.2) * w}px, ${f.y + jit(1.2) * w}px) ` +
                              `scale(${f.s}) rotate(${f.r + jit(.4) * w}deg)`;
        if (++i < frames.length) setTimeout(tick, 1000 / FPS); else done && done();
      };
      tick();
    }
    function pull(rec) {
      if (busy || opened) return;
      busy = true;
      opened = rec;
      rec.tok++;
      if (navigator.vibrate) navigator.vibrate(8);
      const b = rec.el.querySelector("img").getBoundingClientRect();
      const size = Math.min(innerWidth * 0.84, innerHeight * 0.6, 600);
      const tx = (innerWidth - size) / 2;
      const ty = Math.max(16, (innerHeight - size - 170) / 2);
      const img = document.createElement("img");
      img.src = new URL(rec.img, ROOT);
      img.alt = "";
      Object.assign(img.style, { left: tx + "px", top: ty + "px", width: size + "px", height: size + "px" });
      popLayer.replaceChildren(img);
      const from = { x: b.left - tx, y: b.top - ty, s: b.width / size };
      const to = { x: 0, y: 0, s: 1, r: -1.2 };
      const mix = (t, r, dy = 0) => ({ x: from.x * (1 - t), y: from.y * (1 - t) + dy, s: from.s + (1 - from.s) * t, r });
      rec.el.classList.remove("up");
      rec.el.style.visibility = "hidden";
      scrim.hidden = false;
      showFrames(img, STILL ? [to] : [mix(0, rec.r0 - 6, -b.height * 0.12), mix(.3, 5), mix(.62, -3),
                                      mix(.9, 1.6), { ...to, s: 1.03, r: -2 }, to], () => {
        tag.querySelector(".who").textContent = rec.artist;
        tag.querySelector(".what").textContent = rec.title;
        const bits = rec.kind === "box" ? [rec.label, rec.year, rec.note] : [rec.label, rec.year, rec.note, rec.price];
        tag.querySelector(".meta").textContent = bits.filter(Boolean).join(" · ");
        const see = tag.querySelector(".see");
        see.href = new URL(rec.href, ROOT);
        see.textContent = rec.kind === "box" ? "See the box" : "See the record";
        tag.hidden = false;
        tag.style.top = ty + size + 18 + "px";
        see.focus({ preventScroll: true });
        busy = false;
      });
    }
    function putBack() {
      if (!opened || busy) return;
      busy = true;
      const rec = opened;
      tag.hidden = true;
      const img = popLayer.querySelector("img");
      const size = parseFloat(img.style.width), tx = parseFloat(img.style.left), ty = parseFloat(img.style.top);
      put(rec, pose(rec, slotOf(rec)), false);
      const b = rec.el.querySelector("img").getBoundingClientRect();
      const home = { x: b.left - tx, y: b.top - ty, s: b.width / size, r: rec.r0 };
      const lerp = (t, r) => ({ x: home.x * t, y: home.y * t, s: 1 + (home.s - 1) * t, r });
      showFrames(img, STILL ? [home] : [lerp(.15, 3), lerp(.5, -4), lerp(.85, 2.5), home], () => {
        popLayer.replaceChildren();
        scrim.hidden = true;
        rec.el.style.visibility = "visible";
        opened = null;
        busy = false;
        rec.el.focus({ preventScroll: true });
        if (STILL) return;
        const p = pose(rec, slotOf(rec));
        play(rec, [at(p, { r: p.r - 2 }), at(p, { r: p.r + 1 }), p]);
      });
    }

    // ---- dig ----
    function dig(dir) {
      if (busy || opened || order.length < 2) return;
      busy = true;
      if (navigator.vibrate) navigator.vibrate(6);
      recs.forEach((r) => r.el.classList.remove("up"));
      const deep = L.W * 1.1;
      let pending = 0;
      const done = () => { if (--pending === 0) { rest(); busy = false; } };
      const m = (a, z) => (t) => ({ X: a.X + (z.X - a.X) * t, Y: a.Y + (z.Y - a.Y) * t, s: a.s + (z.s - a.s) * t, r: z.r });
      if (dir > 0) {
        const gone = recs[order[0]];
        const p = pose(gone, 0);
        play(gone, [at(p, { Y: p.Y + L.W * .1, r: p.r + 2.5 }), at(p, { Y: p.Y + L.W * .42, r: p.r - 1.5 }),
                    at(p, { Y: p.Y + deep })], () => {
          order.push(order.shift());
          pending = 1;
          order.forEach((ri, slot) => {
            const rec = recs[ri];
            dress(rec, slot);
            if (rec === gone || slot >= VIS) return;
            const z = pose(rec, slot);
            const frames = slot === VIS - 1 && order.length > VIS
              ? [at(z, { Y: z.Y + L.W * .3 }), at(z, { Y: z.Y + L.W * .08, r: z.r - 1.5 }), z]   // up at the back
              : [m(pose(rec, slot + 1), z)(.4), m(pose(rec, slot + 1), z)(.8), z];
            pending++;
            play(rec, frames, done);
          });
          done();
        });
      } else {
        order.unshift(order.pop());
        const comes = recs[order[0]];
        pending = 1;
        order.forEach((ri, slot) => {
          const rec = recs[ri];
          dress(rec, slot);
          if (rec === comes) return;
          if (slot === VIS) {                        // the back one sinks out of sight
            rec.el.style.visibility = "visible";
            const a = pose(rec, VIS - 1);
            pending++;
            play(rec, [at(a, { Y: a.Y + L.W * .12 }), at(a, { Y: a.Y + L.W * .4 })], () => {
              rec.el.style.visibility = "hidden";
              done();
            });
            return;
          }
          if (slot > VIS) return;
          const z = pose(rec, slot), a = pose(rec, slot - 1);
          pending++;
          play(rec, [m(a, z)(.4), m(a, z)(.8), z], done);
        });
        const p = pose(comes, 0);
        put(comes, at(p, { Y: p.Y + deep }), false);
        pending++;
        play(comes, [at(p, { Y: p.Y + L.W * .55 }), at(p, { Y: p.Y + L.W * .14, r: p.r + 2 }),
                     at(p, { Y: p.Y - L.W * .03, r: p.r - 1.5 }), p], done);
        done();
      }
    }

    // ---- open and close: records pop up out of the crate, then sink back ----
    function rise() {
      layout();
      rest();
      if (STILL) return;
      busy = true;
      const shown = order.slice(0, VIS).map((ri) => recs[ri]).reverse();   // the back one first
      shown.forEach((rec) => { const p = pose(rec, slotOf(rec)); put(rec, at(p, { Y: p.Y + L.W * 1.1 }), false); });
      shown.forEach((rec, n) => setTimeout(() => {
        const p = pose(rec, slotOf(rec));
        play(rec, [at(p, { Y: p.Y + L.W * .5 }), at(p, { Y: p.Y + L.W * .1, r: p.r + 2 }),
                   at(p, { Y: p.Y - L.W * .04, r: p.r - 1.5 }), p],
             n === shown.length - 1 ? () => { busy = false; } : undefined);
      }, n * 110));
    }
    async function close() {
      if (closed) return;
      if (opened) { tag.hidden = true; popLayer.replaceChildren(); scrim.hidden = true; opened = null; }
      closed = true;
      busy = true;
      removeEventListener("keydown", onKey);
      removeEventListener("resize", onResize);
      if (!STILL) {
        order.slice(0, VIS).forEach((ri, n) => setTimeout(() => {
          const rec = recs[ri], p = pose(rec, n);
          play(rec, [at(p, { Y: p.Y + L.W * .3 }), at(p, { Y: p.Y + L.W * 1.1 })]);
        }, n * 60));
        await wait(VIS * 60 + 260);
      }
      host.remove();
      onClosed();
    }

    // ---- wiring ----
    for (const rec of recs) {
      if (HOVER) {
        rec.el.addEventListener("pointerenter", () => lift(rec));
        rec.el.addEventListener("pointerleave", () => drop(rec));
      }
      rec.el.addEventListener("focus", () => { if (rec.el.matches(":focus-visible")) lift(rec); });
      rec.el.addEventListener("blur", () => drop(rec));
      rec.el.addEventListener("click", () => pull(rec));
    }
    host.querySelector(".fwd").addEventListener("click", () => dig(1));
    host.querySelector(".back").addEventListener("click", () => dig(-1));
    if (!opts.stay) host.querySelector(".put-away").addEventListener("click", close);
    tag.querySelector(".put").onclick = putBack;
    scrim.onclick = putBack;
    function onKey(e) {
      if (e.key === "Escape") { if (opened) putBack(); else if (!opts.stay) close(); }
      else if (!opened && e.key === "ArrowRight") { e.preventDefault(); dig(1); }
      else if (!opened && e.key === "ArrowLeft") { e.preventDefault(); dig(-1); }
    }
    let rt;
    function onResize() { clearTimeout(rt); rt = setTimeout(() => { if (!opened && !busy) { layout(); rest(); } }, 120); }
    addEventListener("keydown", onKey);
    addEventListener("resize", onResize);
    let sx = null, sy = null;
    stage.addEventListener("touchstart", (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
    stage.addEventListener("touchend", (e) => {
      if (sx === null) return;
      const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) dig(dx < 0 ? 1 : -1);
      sx = null;
    });
    let wheel = 0, wheelT = 0;
    stage.addEventListener("wheel", (e) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      const now = performance.now();
      if (now - wheelT > 400) wheel = 0;
      wheelT = now;
      wheel += e.deltaX;
      if (Math.abs(wheel) > 60) { dig(wheel > 0 ? 1 : -1); wheel = -1e6 * Math.sign(wheel); }
    }, { passive: false });

    rise();
    return { close };
  }

  function once(cls, make) {
    let el = document.querySelector("." + cls);
    if (!el) { el = make(); el.classList.add(cls); document.body.appendChild(el); }
    return el;
  }

  const spot = document.querySelector("[data-crate]");
  if (spot) inPlace(spot);
  const drawing = document.querySelector('.page > .rail img[src*="record-crate"]');
  if (drawing) doorway(drawing);
})();
