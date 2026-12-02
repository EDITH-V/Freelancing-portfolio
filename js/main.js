/* ==========================================================================
   VIGNESH — page orchestration: loader, smooth scroll, scroll-driven motion,
   menu, header tone, reveals.
   ========================================================================== */
(function () {
  'use strict';

  /* ---- Contact details: fill these in ----------------------------------
     Any channel left empty is hidden from the page automatically.        */
  const CONTACT = {
    email: 'edith231219@gmail.com',
    whatsapp: '919342857466',    // digits with country code
    instagram: '',               // full URL
    linkedin: '',                // full URL
  };

  const doc = document.documentElement;
  const body = document.body;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pinnedMQ = window.matchMedia('(min-width: 1024px) and (min-height: 600px)');
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  const TONE_BG = { paper: '#FBFAF7', mist: '#F1EFEA', night: '#121A23' };
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  /* ---- Contact wiring --------------------------------------------------- */
  const hrefFor = {
    email: v => `mailto:${v}`,
    whatsapp: v => `https://wa.me/${v.replace(/\D/g, '')}`,
    instagram: v => v,
    linkedin: v => v,
  };
  const primary = CONTACT.email ? 'email' : CONTACT.whatsapp ? 'whatsapp' : CONTACT.instagram ? 'instagram' : 'linkedin';
  $$('[data-contact]').forEach(a => {
    let key = a.dataset.contact;
    if (key === 'primary') key = primary;
    const val = CONTACT[key];
    if (!val) { (a.closest('li') || a).remove(); return; }
    a.href = hrefFor[key](val);
    if (key !== 'email') { a.target = '_blank'; a.rel = 'noopener'; }
  });

  /* ---- Text splitting --------------------------------------------------- */
  $$('[data-letters]').forEach(el => {
    const t = el.textContent;
    el.setAttribute('aria-label', t);
    el.innerHTML = Array.from(t).map((ch, i) =>
      ch === ' ' ? ' ' : `<span class="l" aria-hidden="true" style="--i:${i}">${ch}</span>`).join('');
  });
  $$('[data-words]').forEach(el => {
    const words = el.textContent.trim().split(/\s+/);
    el.innerHTML = words.map(w => `<span class="w">${w}</span>`).join(' ');
  });

  /* ---- Elements --------------------------------------------------------- */
  const hdr = $('.hdr');
  const progressEl = $('.progress');
  const heroIntro = $('.hero__intro');
  const heroMeta = $('.hero__meta');
  const work = $('.work');
  const projs = $$('.proj');
  const words = $$('.work-intro__title .w');
  const wordsHost = $('.work-intro__title');
  const toneEls = $$('[data-tone]').filter(el => el !== hdr && !el.classList.contains('work'));

  /* ---- Smooth scroll ---------------------------------------------------- */
  let lenis = null;
  if (window.Lenis && !reduced) {
    lenis = new window.Lenis({ lerp: 0.095, smoothWheel: true, wheelMultiplier: 0.95 });
    lenis.stop();
  }
  window.scrollTo(0, 0);

  function scrollToTarget(target) {
    if (lenis) lenis.scrollTo(target, { duration: 1.6, offset: 0, force: true });
    else {
      const y = typeof target === 'number' ? target : target.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
    }
  }

  /* ---- Measurements ----------------------------------------------------- */
  let vw = 0, vh = 0, docH = 0, pinned = pinnedMQ.matches;
  let zones = [], projData = [], wordsBox = null;

  function measure() {
    vw = window.innerWidth; vh = window.innerHeight;
    docH = doc.scrollHeight;
    pinned = pinnedMQ.matches;
    const sy = window.scrollY;
    const box = el => { const r = el.getBoundingClientRect(); return { top: r.top + sy, bottom: r.bottom + sy, h: r.height }; };
    zones = toneEls.map(el => Object.assign(box(el), {
      tone: el.dataset.tone, el,
      bg: el.classList.contains('proj') ? el.style.getPropertyValue('--bg').trim() : (TONE_BG[el.dataset.tone] || '#FBFAF7'),
    }));
    projData = projs.map(el => {
      const b = box(el);
      const giant = $('.proj__giant', el);
      const gb = box(giant);
      return {
        el, top: b.top, h: b.h, bg: el.style.getPropertyValue('--bg').trim(),
        giant, giantTop: gb.top, giantH: gb.h, giantW: giant.scrollWidth,
        figs: $$('.frame', el),
      };
    });
    wordsBox = wordsHost ? box(wordsHost) : null;
    if (window.Mosaic && window.Mosaic.canvas) { try { window.Mosaic.measure(); } catch (err) { console.warn(err); } }
    dirty = true;
  }

  /* ---- Scroll-driven update -------------------------------------------- */
  const TONE_PROGRESS = { paper: '#141C24', light: '#141C24', mist: '#141C24', dark: '#F4EFE4', orange: '#170E0A', night: '#F4EFE4' };
  let lastTone = '', lastBg = '', lastHdrBg = '', lastWordsOn = -1, dirty = true;

  function update(y) {
    // progress rail
    const sp = clamp(y / Math.max(1, docH - vh));
    progressEl.style.setProperty('--sp', sp.toFixed(4));

    // header: mark + tone
    hdr.classList.toggle('show-mark', y > vh * 0.55);
    hdr.classList.toggle('is-solid', y > vh * 0.85);
    const probe = y + 34;
    let tone = 'paper', zbg = '#FBFAF7';
    for (const z of zones) if (probe >= z.top && probe < z.bottom) { tone = z.tone; zbg = z.bg; break; }
    if (zbg !== lastHdrBg) { hdr.style.setProperty('--hdr-bg', zbg); lastHdrBg = zbg; }
    if (tone !== lastTone) {
      hdr.dataset.tone = tone;
      progressEl.style.setProperty('--prog-c', TONE_PROGRESS[tone] || '#141C24');
      lastTone = tone;
    }

    // hero copy drifts away as the wordmark shatters
    if (!reduced) {
      const f = clamp(y / (vh * 0.45));
      heroIntro.style.transform = f ? `translate3d(0, ${(-f * 50).toFixed(1)}px, 0)` : '';
      // also fade out before it can slide under the header
      const hdrClear = clamp((heroIntro.getBoundingClientRect().top - hdr.offsetHeight) / 90);
      heroIntro.style.opacity = f ? String(Math.min(clamp(1 - f * 1.25), hdrClear)) : '';
      heroMeta.style.opacity = body.classList.contains('is-intro') ? String(clamp(1 - f * 2)) : '';
    }

    // mosaic
    if (window.Mosaic && window.Mosaic.ready) { try { window.Mosaic.render(y); } catch (err) { window.Mosaic.ready = false; console.warn(err); } }

    // work intro — words light up as you read
    if (wordsBox && words.length) {
      const top = wordsBox.top - y;
      const p = reduced ? 1 : clamp((vh * 0.88 - top) / (vh * 0.55 + wordsBox.h * 0.4));
      const on = Math.round(p * words.length);
      if (on !== lastWordsOn) {
        words.forEach((w, i) => w.classList.toggle('on', i < on));
        lastWordsOn = on;
      }
    }

    // case studies
    let active = null;
    const mid = y + vh * 0.55;
    for (const d of projData) if (mid >= d.top && mid < d.top + d.h) { active = d; break; }
    let bg = active ? active.bg : (projData.length && y < projData[0].top ? projData[0].bg : projData[projData.length - 1].bg);
    if (bg !== lastBg) { work.style.setProperty('--work-bg', bg); lastBg = bg; }

    for (const d of projData) {
      const near = y + vh > d.top - vh * 0.2 && y < d.top + d.h + vh * 0.2;
      if (!near) continue;
      if (pinned) {
        const p = clamp((y - d.top) / Math.max(1, d.h - vh));
        const isActive = d === active;
        d.el.classList.toggle('is-on', isActive);
        d.el.classList.toggle('is-late', isActive && p > 0.34);
        // giant brand name sweeps across the whole time the section is on screen
        const pe = clamp((y - (d.top - vh)) / d.h);
        const gx = lerp(vw * 0.85, -d.giantW + vw * 0.3, pe);
        d.giant.style.setProperty('--gx', gx.toFixed(1) + 'px');
        if (!reduced) {
          const k = 0.5 - p;
          d.figs[0] && d.figs[0].style.setProperty('--py', (k * 60).toFixed(1) + 'px');
          d.figs[1] && d.figs[1].style.setProperty('--py', (k * 110).toFixed(1) + 'px');
          d.figs[2] && d.figs[2].style.setProperty('--py', (k * 160).toFixed(1) + 'px');
        }
      } else {
        const q = clamp((y + vh - d.giantTop) / (vh + d.giantH));
        const gx = lerp(vw * 0.35, -d.giantW + vw * 0.65, q);
        d.giant.style.setProperty('--gx', gx.toFixed(1) + 'px');
        if (!reduced && d.figs[2]) d.figs[2].style.setProperty('--py', ((0.5 - q) * 70).toFixed(1) + 'px');
      }
    }
  }

  /* Flowing (mobile / tablet-portrait) case studies use observers */
  const flowIO = new IntersectionObserver(entries => {
    if (pinned) return;
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      const proj = e.target.closest('.proj');
      proj.classList.add(e.target.classList.contains('proj__detail') ? 'is-late' : 'is-on');
    });
  }, { rootMargin: '0px 0px -18% 0px', threshold: 0.01 });
  projs.forEach(p => { flowIO.observe($('.proj__copy', p)); flowIO.observe($('.proj__detail', p)); });

  /* Generic reveals */
  const revealIO = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('is-in'); revealIO.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
  $$('.rv').forEach(el => revealIO.observe(el));

  /* ---- Main loop -------------------------------------------------------- */
  let lastY = -1;
  function frame(t) {
    if (lenis) lenis.raf(t);
    const y = window.scrollY;
    if (y !== lastY || dirty) { update(y); lastY = y; dirty = false; }
    requestAnimationFrame(frame);
  }

  /* ---- Resize ----------------------------------------------------------- */
  let rT;
  function onResize() {
    clearTimeout(rT);
    rT = setTimeout(() => {
      const was = pinned;
      measure();
      if (was !== pinned) {
        projs.forEach(p => {
          p.classList.remove('is-on', 'is-late');
          $$('.frame', p).forEach(f => f.style.removeProperty('--py'));
        });
        // re-run flow observers for the new mode
        projs.forEach(p => { flowIO.unobserve($('.proj__copy', p)); flowIO.unobserve($('.proj__detail', p)); flowIO.observe($('.proj__copy', p)); flowIO.observe($('.proj__detail', p)); });
        dirty = true;
      }
    }, 120);
  }
  window.addEventListener('resize', onResize);
  pinnedMQ.addEventListener ? pinnedMQ.addEventListener('change', onResize) : pinnedMQ.addListener(onResize);
  if ('ResizeObserver' in window) {
    let lastH = 0;
    new ResizeObserver(() => { const h = doc.scrollHeight; if (Math.abs(h - lastH) > 4) { lastH = h; onResize(); } }).observe(body);
  }

  /* ---- Menu ------------------------------------------------------------- */
  const menu = $('#menu');
  const burger = $('.hdr__burger');
  const panel = $('.menu__panel');
  $$('.menu__panel > *').forEach((el, i) => el.style.setProperty('--mi', i));
  let lastFocus = null;
  function openMenu() {
    lastFocus = document.activeElement;
    menu.classList.add('is-open');
    menu.removeAttribute('inert');
    menu.setAttribute('aria-hidden', 'false');
    burger.setAttribute('aria-expanded', 'true');
    if (lenis) lenis.stop();
    setTimeout(() => $('.menu__close').focus({ preventScroll: true }), 60);
  }
  function closeMenu(restoreFocus = true) {
    menu.classList.remove('is-open');
    menu.setAttribute('inert', '');
    menu.setAttribute('aria-hidden', 'true');
    burger.setAttribute('aria-expanded', 'false');
    if (lenis) lenis.start();
    if (restoreFocus && lastFocus) lastFocus.focus({ preventScroll: true });
  }
  burger.addEventListener('click', openMenu);
  $$('[data-close]', menu).forEach(el => el.addEventListener('click', () => closeMenu()));
  document.addEventListener('keydown', e => {
    if (!menu.classList.contains('is-open')) return;
    if (e.key === 'Escape') closeMenu();
    if (e.key === 'Tab') { // simple focus trap
      const f = $$('a, button', panel);
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  /* ---- In-page links ---------------------------------------------------- */
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href');
    if (id.length < 2) return;
    const target = id === '#top' ? 0 : $(id);
    if (target === null) return;
    e.preventDefault();
    const fromMenu = menu.contains(a);
    if (fromMenu) closeMenu(false);
    setTimeout(() => scrollToTarget(target), fromMenu ? 250 : 0);
  });

  /* ---- Loader ----------------------------------------------------------- */
  const countEl = $('.loader__count span');
  const loaderEl = $('.loader');
  const critical = ['assets/work/brewblue-d-0.webp', 'assets/work/brewblue-d-3.webp', 'assets/work/brewblue-m-0.webp'];
  let loaded = 0, shown = 0;
  const total = critical.length + 1;
  const bump = () => { loaded++; };
  critical.forEach(src => { const im = new Image(); im.onload = im.onerror = bump; im.src = src; });
  const fontsReady = Promise.all([
    document.fonts ? document.fonts.load('640 100px Fraunces') : Promise.resolve(),
    document.fonts ? document.fonts.load('600 72px Fraunces') : Promise.resolve(),
    document.fonts ? document.fonts.load('400 24px Fraunces') : Promise.resolve(),
    document.fonts ? document.fonts.load('500 16px Archivo') : Promise.resolve(),
  ]).catch(() => {}).then(() => (document.fonts ? document.fonts.ready : null)).then(bump);

  const t0 = performance.now();
  const MIN = reduced ? 300 : 1300, MAX = 6000;
  function tickLoader(now) {
    const target = loaded / total;
    shown += (target - shown) * 0.12;
    const elapsed = now - t0;
    const timeCap = clamp(elapsed / MIN);       // never look faster than MIN
    const val = Math.min(shown, timeCap);
    countEl.textContent = Math.round(val * 100);
    loaderEl.style.setProperty('--load', val.toFixed(3));
    if ((loaded >= total && val > 0.985) || elapsed > MAX) { countEl.textContent = '100'; loaderEl.style.setProperty('--load', 1); finish(); return; }
    requestAnimationFrame(tickLoader);
  }
  requestAnimationFrame(tickLoader);
  setTimeout(() => { if (!finished) finish(); }, MAX + 400); // background tabs pause rAF

  let finished = false;
  function finish() {
    if (finished) return;
    finished = true;
    window.scrollTo(0, 0);
    // Build the mosaic once fonts are in, before the curtain lifts
    if (window.Mosaic) try {
      window.Mosaic.init({
        canvas: $('.mosaic'),
        wordmark: $('.wordmark'),
        slots: $$('.svc__art'),
        color: getComputedStyle(doc).getPropertyValue('--c-accent').trim() || '#E2452D',
      });
    } catch (err) { console.warn('Mosaic disabled:', err); }
    measure();
    body.classList.add('is-loaded');
    setTimeout(() => {
      body.classList.remove('is-loading');
      body.classList.add('is-intro');
      heroIntro.classList.add('is-in');
      if (lenis) lenis.start();
    }, 380);
    requestAnimationFrame(frame);
  }
})();
