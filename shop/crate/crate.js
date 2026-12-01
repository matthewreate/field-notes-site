/* The crate (shop/crate/), moved like stop motion: every move is a few held frames at 10 a
   second, each frame a little off (hand-moved), the last one exact. Nothing tweens.

   Point at a record: it lifts and swings on a brass pin.  Click: it comes off the pin and
   out to you, with a typed strip and a link to its page.  Dig (button, arrow keys, sideways
   swipe): the front record drops into the crate, the rest shuffle forward, the next one comes
   up at the back.  The records come from window.CRATE, which scripts/shop_crate.py writes. */
(() => {
  const RECS = window.CRATE || [];
  const stage = document.querySelector(".stage");
  const recsLayer = stage.querySelector(".recs");
  const crate = stage.querySelector(".crate");
  const inside = stage.querySelector(".inside");
  const floor = stage.querySelector(".floor");
  const frontLine = document.querySelector(".front");
  const scrim = document.querySelector(".scrim");
  const popLayer = document.querySelector(".pop");
  const tag = document.querySelector(".tag");

  const FPS = 10;
  const VIS = 5;                                   // records you can see in the crate
  const STILL = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const HOVER = matchMedia("(hover: hover) and (pointer: fine)").matches;

  // the same little wobble every load, per record
  function rng(seed) {
    let h = 2166136261;
    for (const c of String(seed)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
    return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; };
  }
  const jit = (a) => (Math.random() * 2 - 1) * a;

  // ---- records -------------------------------------------------------------
  const recs = RECS.map((r, i) => {
    const el = document.createElement("button");
    el.type = "button";
    el.className = "rec";
    el.setAttribute("aria-label", `${r.artist}, ${r.title}, ${r.price}`);
    el.innerHTML = `<img src="img/${r.img}" alt="" draggable="false"><span class="brad"></span>`;
    recsLayer.appendChild(el);
    const R = rng(r.id);
    return { ...r, i, el, r0: (R() * 2 - 1) * 1.8, xo: (R() * 2 - 1) * 0.022, tok: 0 };
  });
  let order = recs.map((_, i) => i);              // order[slot] = index into recs
  const slotOf = (rec) => order.indexOf(rec.i);

  // ---- layout --------------------------------------------------------------
  let L = {};
  function layout() {
    const sw = stage.clientWidth;
    const W = Math.max(200, Math.min(sw * 0.8, 440, (innerHeight - 160) / 1.56));
    const CW = W * 1.14, CH = W * 0.62;
    const top = W * 0.17, reveal = W * 0.32, step = W * 0.095;
    const rimY = top + reveal + (VIS - 1) * step;
    const H = rimY + CH + W * 0.07;
    L = { sw, W, CW, CH, top, reveal, step, rimY, H, cx: sw / 2, cl: (sw - CW) / 2 };
    stage.style.height = H + "px";
    // records are clipped at the crate's floor, so a dropped record vanishes into it
    recsLayer.style.clipPath =
      `polygon(-50% -50%, 150% -50%, 150% ${rimY + CH - 2}px, -50% ${rimY + CH - 2}px)`;
    Object.assign(inside.style, {
      left: L.cl + W * 0.02 + "px", top: rimY + W * 0.02 + "px",
      width: CW - W * 0.04 + "px", height: CH - W * 0.04 + "px",
    });
    Object.assign(floor.style, {
      left: L.cl - W * 0.06 + "px", top: rimY + CH - W * 0.05 + "px",
      width: CW + W * 0.12 + "px", height: W * 0.13 + "px",
    });
    for (const r of recs) { r.el.style.width = r.el.style.height = W + "px"; }
    drawCrate();
    rest();
  }

  // ---- the crate: cut paper, every edge a scissor snip ----------------------
  function drawCrate() {
    const { W, CW, CH, cl, rimY } = L;
    const R = rng("crate");
    const j = (a) => (R() * 2 - 1) * a * W;
    const P = (pts) => "M" + pts.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join("L") + "Z";
    const rr = (x, y, w, h, rad, wob) => {       // a rounded rectangle cut in short snips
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
    // the face, with a grid of square holes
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
    // the rim strip, glued on top, with the handle slot
    const strip = P([[j(.002), j(.003)], [CW * .5, j(.004)], [CW + j(.002), j(.003)],
                     [CW + j(.002), rim - bar * .45 + j(.004)], [CW * .5, rim - bar * .4 + j(.006)],
                     [j(.002), rim - bar * .45 + j(.004)]]);
    const sw = W * 0.34, sh = W * 0.06, sx = (CW - sw) / 2, sy = W * 0.032;
    const slot = rr(sx, sy, sw, sh, sh / 2, 0.002);
    crate.setAttribute("viewBox", `0 0 ${CW} ${CH}`);
    Object.assign(crate.style, { left: cl + "px", top: rimY + "px", width: CW + "px", height: CH + "px" });
    crate.innerHTML = `
      <defs>
        <filter id="grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="3" seed="4" result="n"/>
          <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .5 -.12" result="speck"/>
          <feComposite in="speck" in2="SourceGraphic" operator="in" result="s2"/>
          <feComposite in="s2" in2="SourceGraphic" operator="over"/>
        </filter>
      </defs>
      <path d="${face}" fill="var(--crate)" fill-rule="evenodd" filter="url(#grain)"/>
      <path d="${strip}${slot}" fill="var(--crate-rim)" fill-rule="evenodd" filter="url(#grain)"
            style="filter:url(#grain) drop-shadow(0 1.5px 1px rgba(40,25,15,.35))"/>`;
  }

  // ---- poses ---------------------------------------------------------------
  function pose(rec, slot) {
    const s = Math.min(slot, VIS - 1);
    const sc = 1 - 0.028 * s;
    const w = L.W * sc;
    return {
      X: L.cx - w / 2 + rec.xo * L.W,
      Y: L.rimY - L.reveal - s * L.step,
      r: rec.r0, s: sc,
    };
  }
  function put(rec, p, wobble) {
    const k = 0.06 * L.W * (1 - p.s);               // the pin is the scale's origin
    const x = p.X - k + (wobble ? jit(0.9) : 0);
    const y = p.Y - k + (wobble ? jit(0.9) : 0);
    const r = p.r + (wobble ? jit(0.35) : 0);
    rec.el.style.transform = `translate(${x}px, ${y}px) rotate(${r}deg) scale(${p.s})`;
  }
  // play a list of poses, one per frame; a newer play on the same record cancels it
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

  // ---- point at it: lift and swing on the pin --------------------------------
  let busy = false, opened = null;
  function lift(rec) {
    if (busy || opened) return;
    const p = pose(rec, slotOf(rec));
    const up = L.W * 0.11;
    rec.el.classList.add("up");
    play(rec, [
      at(p, { Y: p.Y - up * .45, r: p.r - 1 }),
      at(p, { Y: p.Y - up * .85, r: p.r + 1.5 }),
      at(p, { Y: p.Y - up, r: p.r - 5 }),
      at(p, { Y: p.Y - up, r: p.r + 3.4 }),
      at(p, { Y: p.Y - up, r: p.r - 1.9 }),
      at(p, { Y: p.Y - up, r: p.r + .9 }),
      at(p, { Y: p.Y - up, r: p.r }),
    ]);
  }
  function drop(rec) {
    if (busy || opened || !rec.el.classList.contains("up")) return;
    const p = pose(rec, slotOf(rec));
    play(rec, [at(p, { Y: p.Y - L.W * .05, r: p.r + .8 }), p], () => rec.el.classList.remove("up"));
  }

  // ---- click: off the pin and out to you ------------------------------------
  function pull(rec) {
    if (busy || opened) return;
    busy = true;
    opened = rec;
    rec.tok++;                                      // stop any swing in progress
    if (navigator.vibrate) navigator.vibrate(8);
    const b = rec.el.querySelector("img").getBoundingClientRect();
    const size = Math.min(innerWidth * 0.84, innerHeight * 0.6, 600);
    const tx = (innerWidth - size) / 2;
    const ty = Math.max(16, (innerHeight - size - 170) / 2);
    const img = document.createElement("img");
    img.src = `img/${rec.img}`;
    img.alt = "";
    Object.assign(img.style, { left: tx + "px", top: ty + "px", width: size + "px", height: size + "px" });
    popLayer.replaceChildren(img);
    const from = { x: b.left - tx, y: b.top - ty, s: b.width / size, r: rec.r0 };
    const to = { x: 0, y: 0, s: 1, r: -1.2 };
    const mix = (t, r, dy = 0) => ({
      x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t + dy,
      s: from.s + (to.s - from.s) * t, r,
    });
    const frames = [
      mix(0, rec.r0 - 6, -b.height * 0.12),        // yanked up off the pin
      mix(.3, 5),
      mix(.62, -3),
      mix(.9, 1.6),
      { ...to, s: 1.03, r: -2 },
      to,
    ];
    rec.el.classList.remove("up");
    rec.el.style.visibility = "hidden";
    scrim.hidden = false;
    showFrames(img, STILL ? [to] : frames, () => {
      fillTag(rec);
      tag.hidden = false;
      tag.style.top = ty + size + 18 + "px";
      tag.querySelector(".see").focus({ preventScroll: true });
      busy = false;
    });
  }
  function showFrames(img, frames, done) {
    let i = 0;
    const tick = () => {
      const f = frames[i], last = i === frames.length - 1;
      const w = last ? 0 : 1;
      img.style.transform = `translate(${f.x + jit(1.2) * w}px, ${f.y + jit(1.2) * w}px) ` +
                            `scale(${f.s}) rotate(${f.r + jit(.4) * w}deg)`;
      if (++i < frames.length) setTimeout(tick, 1000 / FPS); else done && done();
    };
    tick();
  }
  function fillTag(rec) {
    tag.querySelector(".who").textContent = rec.artist;
    tag.querySelector(".what").textContent = rec.title;
    const bits = rec.kind === "box" ? [rec.label, rec.year, rec.note] : [rec.label, rec.year, rec.note, rec.price];
    tag.querySelector(".meta").textContent = bits.filter(Boolean).join(" · ");
    const see = tag.querySelector(".see");
    see.href = rec.href;
    see.textContent = rec.kind === "box" ? "See the box" : "See the record";
  }
  function putBack() {
    if (!opened || busy) return;
    busy = true;
    const rec = opened;
    tag.hidden = true;
    const img = popLayer.querySelector("img");
    const size = parseFloat(img.style.width);
    const tx = parseFloat(img.style.left), ty = parseFloat(img.style.top);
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
      // lands with one last little swing
      const p = pose(rec, slotOf(rec));
      play(rec, [at(p, { r: p.r - 2 }), at(p, { r: p.r + 1 }), p]);
    });
  }

  // ---- dig -----------------------------------------------------------------
  function dig(dir) {
    if (busy || opened || order.length < 2) return;
    busy = true;
    if (navigator.vibrate) navigator.vibrate(6);
    recs.forEach((r) => r.el.classList.remove("up"));
    const deep = L.W * 1.1;
    if (dir > 0) {
      const gone = recs[order[0]];
      const p = pose(gone, 0);
      play(gone, [at(p, { Y: p.Y + L.W * .1, r: p.r + 2.5 }), at(p, { Y: p.Y + L.W * .42, r: p.r - 1.5 }),
                  at(p, { Y: p.Y + deep })], () => {
        order.push(order.shift());
        let pending = 0;
        order.forEach((ri, slot) => {
          const rec = recs[ri];
          if (rec === gone) { dress(rec, slot); return; }
          dress(rec, slot);
          if (slot >= VIS) return;
          const a = pose(rec, slot + 1), z = pose(rec, slot);
          let frames;
          if (slot === VIS - 1 && order.length > VIS) {
            // the next one comes up at the back
            frames = [at(z, { Y: z.Y + L.W * .3 }), at(z, { Y: z.Y + L.W * .08, r: z.r - 1.5 }), z];
          } else {
            const m = (t) => ({ X: a.X + (z.X - a.X) * t, Y: a.Y + (z.Y - a.Y) * t, s: a.s + (z.s - a.s) * t, r: z.r });
            frames = [m(.4), m(.8), z];
          }
          pending++;
          play(rec, frames, () => { if (--pending === 0) finish(); });
        });
        if (pending === 0) finish();
      });
    } else {
      order.unshift(order.pop());
      const comes = recs[order[0]];
      let pending = 0;
      order.forEach((ri, slot) => {
        const rec = recs[ri];
        dress(rec, slot);
        if (rec === comes) return;
        const z = pose(rec, slot);
        if (slot >= VIS) {
          if (slot === VIS) {   // the back one sinks out of sight
            rec.el.style.visibility = "visible";
            const a = pose(rec, VIS - 1);
            pending++;
            play(rec, [at(a, { Y: a.Y + L.W * .12 }), at(a, { Y: a.Y + L.W * .4 })], () => {
              rec.el.style.visibility = "hidden";
              if (--pending === 0) finish();
            });
          }
          return;
        }
        const a = pose(rec, slot - 1);
        const m = (t) => ({ X: a.X + (z.X - a.X) * t, Y: a.Y + (z.Y - a.Y) * t, s: a.s + (z.s - a.s) * t, r: z.r });
        pending++;
        play(rec, [m(.4), m(.8), z], () => { if (--pending === 0) finish(); });
      });
      const p = pose(comes, 0);
      put(comes, at(p, { Y: p.Y + deep }), false);
      pending++;
      play(comes, [at(p, { Y: p.Y + L.W * .55 }), at(p, { Y: p.Y + L.W * .14, r: p.r + 2 }),
                   at(p, { Y: p.Y - L.W * .03, r: p.r - 1.5 }), p], () => { if (--pending === 0) finish(); });
    }
  }
  function finish() { rest(); busy = false; }

  // ---- wiring --------------------------------------------------------------
  for (const rec of recs) {
    if (HOVER) {
      rec.el.addEventListener("pointerenter", () => lift(rec));
      rec.el.addEventListener("pointerleave", () => drop(rec));
    }
    rec.el.addEventListener("focus", () => { if (rec.el.matches(":focus-visible")) lift(rec); });
    rec.el.addEventListener("blur", () => drop(rec));
    rec.el.addEventListener("click", () => pull(rec));
  }
  document.querySelector(".dig .fwd").addEventListener("click", () => dig(1));
  document.querySelector(".dig .back").addEventListener("click", () => dig(-1));
  tag.querySelector(".put").addEventListener("click", putBack);
  scrim.addEventListener("click", putBack);
  addEventListener("keydown", (e) => {
    if (e.key === "Escape") putBack();
    else if (!opened && e.key === "ArrowRight") { e.preventDefault(); dig(1); }
    else if (!opened && e.key === "ArrowLeft") { e.preventDefault(); dig(-1); }
  });
  // a sideways swipe on the crate digs (a trackpad's two-finger swipe too)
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

  if (!HOVER) {
    document.querySelector(".how").textContent =
      "Tap a record to pull it out. Swipe the crate sideways, or dig, to flip through.";
  }

  let rt;
  addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { if (!opened) layout(); }, 120); });
  layout();
})();
