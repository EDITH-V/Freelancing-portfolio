/* ==========================================================================
   Mosaic — the wordmark shatters into its own letters on scroll, and the
   letters re-assemble into an illustration for every service chapter.
   Pure canvas, no dependencies. Exposes window.Mosaic.
   ========================================================================== */
(function () {
  'use strict';

  const CHARS = 'vignesh';
  const FONT_FAMILY = 'Fraunces';
  const SPRITE_FONT = 72;
  const SPRITE = 104;

  /* ---- Illustrations (100 × 100 unit space) ----------------------------- */
  const SHAPES = {
    cursor(ctx) {
      ctx.fill(new Path2D('M26 4 L26 88 L44 70 L57 97 L72 90 L59 64 L86 64 Z'));
    },
    megaphone(ctx) {
      ctx.fill(new Path2D('M8 39 H27 V65 H8 Z M29 39 L70 15 V89 L29 65 Z M32 67 H45 L52 92 H39 Z'));
      ctx.lineWidth = 6.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(72, 52, 14, -0.85, 0.85); ctx.stroke();
      ctx.beginPath(); ctx.arc(72, 52, 25, -0.75, 0.75); ctx.stroke();
    },
    pin(ctx) {
      ctx.fill(new Path2D('M50 3 C29 3 14 19 14 39 C14 64 50 97 50 97 C50 97 86 64 86 39 C86 19 71 3 50 3 Z M50 22 A16 16 0 1 1 49.99 22 Z'), 'evenodd');
    },
    star(ctx) {
      ctx.fill(new Path2D('M50 1 L58.5 41.5 L99 50 L58.5 58.5 L50 99 L41.5 58.5 L1 50 L41.5 41.5 Z'));
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.arc(50, 50, 32, 0, Math.PI * 2); ctx.stroke();
    },
  };

  /* ---- Helpers ---------------------------------------------------------- */
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const easeInOut = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  function rng(seed) { // mulberry32 — deterministic layouts across reloads
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(a, rand) {
    for (let i = a.length - 1; i > 0; i--) { const j = (rand() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  /* Rasterise a drawing, then pick ~N well-spaced points inside it. */
  function samplePoints(w, h, draw, N, rand) {
    w = Math.max(8, Math.round(w)); h = Math.max(8, Math.round(h));
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#000'; ctx.strokeStyle = '#000';
    draw(ctx, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    const step = Math.max(2, Math.round(Math.sqrt((w * h) / 60000)));
    const cands = [];
    let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        if (data[(y * w + x) * 4 + 3] > 128) {
          cands.push([x, y]);
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
        }
      }
    }
    if (!cands.length) return { pts: [], r: 10, w, h };
    shuffle(cands, rand);

    const area = cands.length * step * step;
    let r = Math.max(1.5, Math.sqrt(area / N) * 0.9);
    let out = poisson(cands, r, w, h);
    for (let k = 0; k < 7 && Math.abs(out.length - N) > N * 0.03; k++) {
      r = Math.max(1.5, r * Math.sqrt(Math.max(1, out.length) / N));
      out = poisson(cands, r, w, h);
    }
    if (out.length > N) out.length = N;
    while (out.length < N) {
      const p = out[(rand() * out.length) | 0] || cands[0];
      out.push([p[0] + (rand() - .5) * r * .6, p[1] + (rand() - .5) * r * .6]);
    }
    return { pts: out, r, bbox: [minX, minY, maxX, maxY], w, h };
  }

  function poisson(cands, r, w, h) {
    const cs = r / Math.SQRT2;
    const gw = Math.ceil(w / cs) + 1, gh = Math.ceil(h / cs) + 1;
    const grid = new Int32Array(gw * gh).fill(-1);
    const out = [];
    const r2 = r * r;
    for (let i = 0; i < cands.length; i++) {
      const [x, y] = cands[i];
      const gx = (x / cs) | 0, gy = (y / cs) | 0;
      let ok = true;
      for (let yy = Math.max(0, gy - 2); yy <= Math.min(gh - 1, gy + 2) && ok; yy++) {
        for (let xx = Math.max(0, gx - 2); xx <= Math.min(gw - 1, gx + 2); xx++) {
          const id = grid[yy * gw + xx];
          if (id >= 0) {
            const dx = out[id][0] - x, dy = out[id][1] - y;
            if (dx * dx + dy * dy < r2) { ok = false; break; }
          }
        }
      }
      if (ok) { grid[gy * gw + gx] = out.length; out.push([x, y]); }
    }
    return out;
  }

  /* ---- Engine ----------------------------------------------------------- */
  const M = {
    ready: false,
    reduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  };

  M.init = function (opts) {
    M.canvas = opts.canvas;
    M.ctx = M.canvas.getContext('2d');
    M.wordmark = opts.wordmark;               // h1
    M.letters = Array.from(opts.wordmark.querySelectorAll('.wordmark__inner > span'));
    M.slots = Array.from(opts.slots);         // .svc__art
    M.color = opts.color || '#E2452D';
    M.onScatter = opts.onScatter || function () {};
    M.lastW = 0; M.lastH = 0;
    M.buildSprites();
    M.ready = false;
    M.measure(true);
    M.ready = !!M.states;
  };

  M.buildSprites = function () {
    M.sprites = {};
    for (const ch of new Set(CHARS)) {
      const c = document.createElement('canvas');
      c.width = c.height = SPRITE;
      const x = c.getContext('2d');
      x.fillStyle = M.color;
      x.font = `680 ${SPRITE_FONT}px ${FONT_FAMILY}, Georgia, serif`;
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(ch, SPRITE / 2, SPRITE / 2 + SPRITE_FONT * 0.06);
      M.sprites[ch] = c;
    }
  };

  M.measure = function (force) {
    const vw = window.innerWidth, vh = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    M.vw = vw; M.vh = vh; M.dpr = dpr;
    M.canvas.width = Math.round(vw * dpr);
    M.canvas.height = Math.round(vh * dpr);

    const widthChanged = Math.abs(vw - M.lastW) > 2;
    const heightJump = Math.abs(vh - M.lastH) > 140;
    const sy = window.scrollY;

    // Anchors are always refreshed (cheap)
    M.slotBoxes = M.slots.map(el => {
      const r = el.getBoundingClientRect();
      return { x: r.left, y: r.top + sy, w: r.width, h: r.height };
    });
    const wr = M.wordmark.getBoundingClientRect();
    M.wordBox = { x: wr.left, y: wr.top + sy, w: wr.width, h: wr.height };

    if (vw < 60 || vh < 60 || M.slotBoxes.some(b => b.w < 20)) { M.ready = !!M.states; return; } // hidden / not laid out yet
    if (force || widthChanged || heightJump || !M.states) {
      M.lastW = vw; M.lastH = vh;
      M.buildStates();
      M.ready = true; M._lastF = undefined;
    } else {
      // keep sampled shapes, just move them with their slots
      M.states.forEach((s, k) => {
        const box = k === 0 ? M.wordBox : M.slotBoxes[k - 1];
        s.ox = box.x; s.oy = box.y;
      });
    }
    M.anchors = [0].concat(M.slotBoxes.map(b => b.y + b.h / 2 - vh / 2));
  };

  M.buildStates = function () {
    const vw = M.vw;
    const N = vw >= 1024 ? 430 : vw >= 700 ? 340 : 230;
    M.N = N;
    const rand = rng(7);
    M.states = [];

    // State 0 — the wordmark itself
    const wb = M.wordBox;
    const fs = parseFloat(getComputedStyle(M.wordmark).fontSize);
    // offset metrics ignore the running scatter transforms
    const wm = M.wordmark;
    const lettersRects = M.letters.map(l => ({
      x: l.offsetLeft - wm.offsetLeft, w: l.offsetWidth, top: l.offsetTop - wm.offsetTop,
    }));
    const w0 = samplePoints(wb.w, wb.h, (ctx) => {
      ctx.font = `640 ${fs}px ${FONT_FAMILY}, Georgia, serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      M.letters.forEach((l, i) => {
        const lr = lettersRects[i];
        ctx.fillText(l.textContent, lr.x + lr.w / 2, lr.top + fs * 0.81);
      });
    }, N, rand);
    M.states.push({ pts: w0.pts, r: w0.r, ox: wb.x, oy: wb.y, center: false });

    // States 1..n — illustrations
    M.slotBoxes.forEach((b, k) => {
      const shape = SHAPES[M.slots[k].dataset.shape] || SHAPES.star;
      const s = samplePoints(b.w, b.h, (ctx, w, h) => {
        const S = Math.min(w, h) * 0.94;
        ctx.translate((w - S) / 2, (h - S) / 2);
        ctx.scale(S / 100, S / 100);
        shape(ctx);
      }, N, rand);
      // re-centre the drawing inside its slot
      if (s.bbox) {
        const cx = (s.bbox[0] + s.bbox[2]) / 2, cy = (s.bbox[1] + s.bbox[3]) / 2;
        const dx = b.w / 2 - cx, dy = b.h / 2 - cy;
        s.pts.forEach(p => { p[0] += dx; p[1] += dy; });
      }
      M.states.push({ pts: s.pts, r: s.r, ox: b.x, oy: b.y });
    });

    // Per-particle personality
    const K = M.states.length;
    M.parts = [];
    for (let i = 0; i < N; i++) {
      const rot = [];
      for (let k = 0; k < K; k++) rot.push((rand() - .5) * Math.PI * 1.1);
      const scatter = [];
      for (let k = 0; k < K; k++) scatter.push([0.03 + rand() * 0.94, 0.06 + rand() * 0.88]);
      M.parts.push({
        ch: CHARS[i % CHARS.length],
        rot, scatter,
        delay: rand() * 0.38,
        size: 0.82 + rand() * 0.36,
        spin: (rand() < .5 ? -1 : 1) * (1.5 + rand() * 2.5),
        arc: (rand() - .5) * 0.5,
      });
    }

    // Letters of the DOM wordmark get their own flight vectors
    M.letterVec = M.letters.map((_, i) => ({
      x: (i - (M.letters.length - 1) / 2) * 0.16 + (rand() - .5) * 0.5,
      y: -0.15 - rand() * 0.55,
      r: (rand() - .5) * 140,
    }));
  };

  /* Draw for a scroll position. Returns nothing; also drives the DOM wordmark. */
  M.render = function (y) {
    if (!M.ready) return;
    const { ctx, vw, vh, dpr, states, parts, anchors } = M;
    const K = states.length;
    const last = anchors[K - 1];

    // Off-screen: once the last illustration has scrolled away, stop drawing.
    const lastBox = M.slotBoxes[M.slotBoxes.length - 1];
    if (y > lastBox.y + lastBox.h + 40) {
      if (!M.cleared) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, M.canvas.width, M.canvas.height); M.cleared = true; }
      M.applyWordmark(1);
      return;
    }
    M.cleared = false;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, M.canvas.width, M.canvas.height);

    if (M.reduced) { // static illustrations, no flight
      for (let k = 1; k < K; k++) M.drawState(k, y);
      return;
    }

    y = Math.max(0, y);
    // Segment lookup
    let k = 0;
    while (k < K - 1 && y > anchors[k + 1]) k++;
    if (k >= K - 1) { // past the last anchor: last shape is simply anchored to the page
      M.applyWordmark(1);
      M.drawState(K - 1, y);
      return;
    }
    const L = Math.max(1, anchors[k + 1] - anchors[k]);
    const t = (y - anchors[k]) / L;
    const hs = k === 0 ? clamp((vh * 0.06) / L, 0, .2) : 0.14;
    const he = 0.14;
    const u = clamp((t - hs) / (1 - hs - he));

    // Wordmark letters scatter during the first half of segment 0
    M.applyWordmark(k === 0 ? easeInOut(clamp(u / 0.5)) : 1);

    if (u <= 0) {
      if (k === 0) return; // pristine hero: the DOM wordmark is the hero
      M.drawState(k, y); return;
    }
    if (u >= 1) { M.drawState(k + 1, y); return; }

    const out = u < 0.5;
    const phase = out ? u / 0.5 : (u - 0.5) / 0.5;
    const A = states[k], B = states[k + 1];
    const D = 0.38;
    const sizeA = A.r * 1.9, sizeB = B.r * 1.9, sizeS = (sizeA + sizeB) / 2;
    const s = SPRITE / SPRITE_FONT;

    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      let e = clamp(phase * (1 + D) - p.delay);
      e = easeInOut(e);
      const sc = p.scatter[k];
      const scx = sc[0] * vw, scy = sc[1] * vh;
      let x0, y0, x1, y1, r0, r1, z0, z1, alpha = 1;
      if (out) {
        const a = A.pts[i];
        x0 = A.ox + a[0]; y0 = A.oy + a[1] - y; r0 = p.rot[k]; z0 = sizeA;
        x1 = scx; y1 = scy; r1 = p.rot[k] + p.spin; z1 = sizeS;
        if (k === 0) alpha = clamp(e * 5);
      } else {
        const b = B.pts[i];
        x0 = scx; y0 = scy; r0 = p.rot[k] + p.spin; z0 = sizeS;
        x1 = B.ox + b[0]; y1 = B.oy + b[1] - y; r1 = p.rot[k + 1]; z1 = sizeB;
      }
      // curved flight
      const dx = x1 - x0, dy = y1 - y0;
      const bend = Math.sin(Math.PI * e) * p.arc;
      const x = x0 + dx * e - dy * bend;
      const yy = y0 + dy * e + dx * bend;
      if (yy < -80 || yy > vh + 80) continue;
      const rot = r0 + (r1 - r0) * e;
      const size = (z0 + (z1 - z0) * e) * p.size * s;
      M.drawGlyph(p.ch, x, yy, rot, size, alpha);
    }
  };

  M.drawState = function (k, y) {
    const st = M.states[k];
    const s = SPRITE / SPRITE_FONT;
    const size = st.r * 1.9 * s;
    for (let i = 0; i < M.parts.length; i++) {
      const p = M.parts[i];
      const a = st.pts[i];
      const yy = st.oy + a[1] - y;
      if (yy < -60 || yy > M.vh + 60) continue;
      M.drawGlyph(p.ch, st.ox + a[0], yy, p.rot[k], size * p.size, 1);
    }
  };

  M.drawGlyph = function (ch, x, y, rot, size, alpha) {
    const { ctx, dpr } = M;
    const c = Math.cos(rot) * dpr, sn = Math.sin(rot) * dpr;
    ctx.globalAlpha = alpha;
    ctx.setTransform(c, sn, -sn, c, x * dpr, y * dpr);
    ctx.drawImage(M.sprites[ch], -size / 2, -size / 2, size, size);
  };

  M.applyWordmark = function (f) {
    if (M.reduced) return;
    if (f === M._lastF) return;
    M._lastF = f;
    document.body.classList.toggle('is-scattering', f > 0);
    const vw = M.vw, vh = M.vh;
    M.letters.forEach((l, i) => {
      if (f <= 0) { l.style.transform = ''; l.style.opacity = ''; return; }
      const v = M.letterVec[i];
      const e = easeOut(f);
      l.style.transform = `translate3d(${(v.x * vw * e).toFixed(1)}px, ${(v.y * vh * e).toFixed(1)}px, 0) rotate(${(v.r * e).toFixed(1)}deg)`;
      l.style.opacity = String(clamp(1 - f * 1.7));
    });
    M.onScatter(f);
  };

  window.Mosaic = M;
})();
