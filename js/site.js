/* Cachas House · JS compartido de index.html, galeria.html y proceso.html */
/* ─── GALLERY DATA ──────────────────────────────── */
const ITEMS = [
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_0560.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_0571.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_0588.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_0589.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_0592.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_0593.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_0595.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_0598.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_0599.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_0602.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_0603.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_0605.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_1501.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_1505.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_15051.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_1506.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_15061.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_1507.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_15071.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_1508.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_1509.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_1510.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_1513.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_1535.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_1652.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_1655.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_1656.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_1658.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_1659.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_1662.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_1663.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_16631.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_3290.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_3299.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_7593.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_7599.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_7685.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_7695.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_7710.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_8170.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_8171.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_8172.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_8173.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_8174.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_8175.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_8176.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_8177.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_8178.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_8179.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_8180.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_8183.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_8195.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_8199.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_8211.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_8216.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_8219.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_8362.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_8372.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_8638.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_8640.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_8659.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_8660.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_9514.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_9523.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_9864.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_9867.jpg', ratio:'4/3' },
  { cat:'portfolio', catLabel:'portafolio', title:'', img:'fotos/IMG_9885.jpg', ratio:'4/3' },
];

/* ─── HERO IMAGE SHOWCASE ───────────────────────── */
const HERO_IMGS = [
  { img: 'fotos/IMG_8172.jpg', label: 'nuestro trabajo' },
  { img: 'fotos/IMG_8175.jpg', label: 'nuestro trabajo' },
  { img: 'fotos/IMG_1658.jpg', label: 'nuestro trabajo' },
  { img: 'fotos/IMG_7593.jpg', label: 'nuestro trabajo' },
  { img: 'fotos/IMG_8180.jpg', label: 'nuestro trabajo' },
  { img: 'fotos/IMG_9885.jpg', label: 'nuestro trabajo' },
];
(function() {
  const card  = document.getElementById('hero-imgshow-card');
  const dotsW = document.getElementById('hero-imgshow-dots');
  const label = document.getElementById('hero-imgshow-label');
  if (!card) return;
  const slides = HERO_IMGS.map((h, i) => {
    const s = document.createElement('div');
    s.className = 'hero-imgshow-slide' + (i === 0 ? ' on' : '');
    s.innerHTML = i < 2 ? `<img src="${h.img}" alt="${h.label}" decoding="async">` : `<img data-src="${h.img}" alt="${h.label}" decoding="async">`;
    card.insertBefore(s, card.querySelector('.hero-imgshow-foot'));
    const d = document.createElement('div');
    d.className = 'hero-imgshow-dot' + (i === 0 ? ' on' : '');
    dotsW.appendChild(d);
    return s;
  });
  const dots = dotsW.querySelectorAll('.hero-imgshow-dot');
  let hIdx = 0;
  function heroNext() {
    slides[hIdx].classList.remove('on');
    dots[hIdx].classList.remove('on');
    hIdx = (hIdx + 1) % slides.length;
    slides[hIdx].classList.add('on');
    /* precarga la siguiente para que el cambio sea suave */
    const nx = slides[(hIdx + 1) % slides.length].querySelector('img[data-src]');
    if (nx) { nx.src = nx.dataset.src; nx.removeAttribute('data-src'); }
    dots[hIdx].classList.add('on');
    label.textContent = HERO_IMGS[hIdx].label;
  }
  setInterval(heroNext, 5000);
})();

/* ─── HERO PARALLAX ─────────────────────────────── */
(function() {
  const hero  = document.getElementById('inicio');
  const layers = hero ? hero.querySelectorAll('.hpx-layer') : [];
  if (!layers.length || window.matchMedia('(hover:none)').matches) return;

  let tX = 0, tY = 0, cX = 0, cY = 0, raf = 0;

  document.addEventListener('mousemove', e => {
    const r = hero.getBoundingClientRect();
    tX = (e.clientX - r.left  - r.width  / 2) / r.width;
    tY = (e.clientY - r.top   - r.height / 2) / r.height;
    if (!raf) raf = requestAnimationFrame(tick);
  });

  function tick() {
    raf = 0;
    cX += (tX - cX) * 0.055;
    cY += (tY - cY) * 0.055;
    layers.forEach(l => {
      const d = parseFloat(l.dataset.depth) || 0.3;
      l.style.transform = `translate3d(${cX * d * 130}px, ${cY * d * 90}px, 0)`;
    });
    if (Math.abs(tX - cX) > 0.001 || Math.abs(tY - cY) > 0.001) {
      raf = requestAnimationFrame(tick);
    }
  }

  /* also reset when mouse leaves hero */
  hero.addEventListener('mouseleave', () => { tX = 0; tY = 0; if (!raf) raf = requestAnimationFrame(tick); });
})();

if (document.getElementById('gcar-track')) {   /* solo en galeria.html */
/* ─── GALLERY CAROUSEL ──────────────────────────── */
let visibleItems = [];
let lbCurrentIdx = 0;
let carIdx = 0;
let carTimer = null;
const CAR_INTERVAL = 5000;

const gcarTrack   = document.getElementById('gcar-track');
const gcarBar     = document.getElementById('gcar-bar');
const gcarChip    = document.getElementById('gcar-chip');
const gcarCounter = document.getElementById('gcar-counter');

function carUpdateOverlay() {
  const item = visibleItems[carIdx];
  if (!item) return;
  gcarChip.textContent    = item.catLabel;
  gcarCounter.textContent = `${carIdx + 1} / ${visibleItems.length}`;
}

/* carga solo la foto actual, la siguiente y la anterior (antes se bajaban las 67 de golpe) */
function carLoad(idx) {
  const slides = gcarTrack.querySelectorAll('.gcar-slide');
  [idx, idx + 1, idx - 1].forEach(k => {
    const img = slides[(k + slides.length) % slides.length]?.querySelector('img[data-src]');
    if (img) { img.src = img.dataset.src; img.removeAttribute('data-src'); }
  });
}

function carGoTo(idx) {
  const slides = gcarTrack.querySelectorAll('.gcar-slide');
  if (!slides.length) return;
  slides[carIdx]?.classList.remove('on');
  carIdx = (idx + visibleItems.length) % visibleItems.length;
  carLoad(carIdx);
  slides[carIdx]?.classList.add('on');
  carUpdateOverlay();
  carResetBar();
}

function carResetBar() {
  gcarBar.style.transition = 'none';
  gcarBar.style.width = '0%';
  requestAnimationFrame(() => requestAnimationFrame(() => {
    gcarBar.style.transition = `width ${CAR_INTERVAL}ms linear`;
    gcarBar.style.width = '100%';
  }));
}

function carStartAuto() {
  if (carTimer) clearInterval(carTimer);
  carTimer = setInterval(() => carGoTo(carIdx + 1), CAR_INTERVAL);
}

function renderCarousel(filter = 'all') {
  visibleItems = filter === 'all' ? ITEMS : ITEMS.filter(i => i.cat === filter);
  carIdx = 0;
  gcarTrack.innerHTML = '';
  visibleItems.forEach((item, i) => {
    const s = document.createElement('div');
    s.className = 'gcar-slide' + (i === 0 ? ' on' : '');
    s.innerHTML = `<img data-src="${item.img}" alt="${item.catLabel}" decoding="async">`;
    gcarTrack.appendChild(s);
  });
  carUpdateOverlay();
  if (carTimer) clearInterval(carTimer);
  carResetBar();
  carStartAuto();
}
renderCarousel();
/* no descargar fotos del portafolio hasta que la galería esté cerca de la pantalla */
new IntersectionObserver((es, o) => { if (es[0].isIntersecting) { carLoad(carIdx); o.disconnect(); } }, { rootMargin: '600px' })
  .observe(document.getElementById('galeria'));

/* Touch swipe on carousel */
let carTouchX = 0;
gcarTrack.addEventListener('touchstart', e => { carTouchX = e.touches[0].clientX; }, { passive: true });
gcarTrack.addEventListener('touchend', e => {
  const dx = e.changedTouches[0].clientX - carTouchX;
  if (Math.abs(dx) > 45) { carGoTo(carIdx + (dx < 0 ? 1 : -1)); carStartAuto(); }
}, { passive: true });

document.getElementById('gcar-prev').addEventListener('click', () => { carGoTo(carIdx - 1); carStartAuto(); });
document.getElementById('gcar-next').addEventListener('click', () => { carGoTo(carIdx + 1); carStartAuto(); });
document.getElementById('gcar-expand').addEventListener('click', () => openLbIdx(carIdx));
gcarTrack.addEventListener('click', () => openLbIdx(carIdx));

document.querySelectorAll('.filt').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filt').forEach(b => b.classList.remove('on'));
    btn.classList.add('on');
    renderCarousel(btn.dataset.f);
  });
});

/* ─── LIGHTBOX ─────────────────────────────────── */
const lb = document.getElementById('lb');
function openLbIdx(idx) {
  lbCurrentIdx = idx;
  const item = visibleItems[idx];
  if (!item) return;
  const lbImg = document.getElementById('lb-img');
  const lbCounter = document.getElementById('lb-counter');
  lbImg.src = item.img || '';
  lbCounter.textContent = `${idx + 1} / ${visibleItems.length}`;
  lb.classList.add('on');
}
function lbStep(dir) {
  const next = (lbCurrentIdx + dir + visibleItems.length) % visibleItems.length;
  openLbIdx(next);
}
function closeLb() { lb.classList.remove('on'); }

document.getElementById('lb-close').addEventListener('click', closeLb);
document.getElementById('lb-prev').addEventListener('click', e => { e.stopPropagation(); lbStep(-1); });
document.getElementById('lb-next').addEventListener('click', e => { e.stopPropagation(); lbStep(1); });
lb.addEventListener('click', e => { if (e.target === lb) closeLb(); });
document.addEventListener('keydown', e => {
  if (!lb.classList.contains('on')) return;
  if (e.key === 'Escape') closeLb();
  if (e.key === 'ArrowLeft')  lbStep(-1);
  if (e.key === 'ArrowRight') lbStep(1);
});

/* swipe support */
let lbTouchX = 0;
lb.addEventListener('touchstart', e => { lbTouchX = e.touches[0].clientX; }, { passive: true });
lb.addEventListener('touchend', e => {
  const dx = e.changedTouches[0].clientX - lbTouchX;
  if (Math.abs(dx) > 50) lbStep(dx < 0 ? 1 : -1);
}, { passive: true });

}

/* ─── REVEAL ───────────────────────────────────── */
function observe() {
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });
  document.querySelectorAll('.rev:not(.in)').forEach(el => io.observe(el));
}
observe();

/* ─── COUNTERS ─────────────────────────────────── */
const cio = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (!e.isIntersecting) return;
    const el = e.target, target = +el.dataset.t, dur = 1500, t0 = performance.now();
    (function tick(now) {
      const p = Math.min((now - t0) / dur, 1);
      el.textContent = Math.round((1 - Math.pow(1 - p, 3)) * target);
      if (p < 1) requestAnimationFrame(tick);
    })(t0);
    cio.unobserve(el);
  });
}, { threshold: .5 });
document.querySelectorAll('.cnt').forEach(el => cio.observe(el));

/* ─── CURSOR ───────────────────────────────────── */
const cur = document.getElementById('cur');
const ring = document.getElementById('cur-ring');
let mx = 0, my = 0, rx = 0, ry = 0;
document.addEventListener('mousemove', e => {
  if (!document.body.classList.contains('cur-on')) document.body.classList.add('cur-on');
  mx = e.clientX; my = e.clientY;
  cur.style.left = mx + 'px'; cur.style.top = my + 'px';
});
(function loop() {
  rx += (mx - rx) * .12; ry += (my - ry) * .12;
  ring.style.left = rx + 'px'; ring.style.top = ry + 'px';
  requestAnimationFrame(loop);
})();
document.querySelectorAll('a, button, .g-item, .filt, .proc, .trk-code-chip').forEach(el => {
  el.addEventListener('mouseenter', () => document.body.classList.add('hov'));
  el.addEventListener('mouseleave', () => document.body.classList.remove('hov'));
});

/* ─── NAV ──────────────────────────────────────── */
const nav = document.getElementById('nav');
nav.classList.add('on');   /* portada clara: el menú va siempre en su versión sólida */

/* ─── MOBILE MENU ──────────────────────────────── */
const burger = document.getElementById('burger');
const mob    = document.getElementById('mob');
burger.addEventListener('click', () => {
  burger.classList.toggle('on');
  mob.classList.toggle('on');
  document.body.style.overflow = mob.classList.contains('on') ? 'hidden' : '';
});
mob.querySelectorAll('a').forEach(a => {
  a.addEventListener('click', () => {
    burger.classList.remove('on');
    mob.classList.remove('on');
    document.body.style.overflow = '';
  });
});

/* ─── FORM → WHATSAPP ───────────────────────────── */
document.getElementById('contact-form')?.addEventListener('submit', function(e) {
  e.preventDefault();
  const fields = this.querySelectorAll('input, select, textarea');
  const nombre   = fields[0].value.trim();
  const telefono = fields[1].value.trim();
  const email    = fields[2].value.trim();
  const tipo     = fields[3].value;
  const desc     = fields[4].value.trim();

  const msg =
    'Hola Cachas House!\n\n' +
    'Estoy listo para que juntos llevemos a cabo un nuevo sueño.\n\n' +
    '*Mis datos de contacto:*\n\n' +
    '*Nombre:* '           + nombre   + '\n' +
    '*Teléfono:* '         + telefono + '\n' +
    '*Email:* '            + email    + '\n' +
    '*Tipo de proyecto:* ' + tipo     + '\n' +
    (desc ? '*Descripción:*\n' + desc + '\n' : '') +
    '\n_Enviado desde cachashouse.com_';

  const url = 'https://wa.me/573012476888?text=' + encodeURIComponent(msg);
  window.open(url, '_blank');

  const btn = this.querySelector('[type=submit]');
  btn.textContent = '✓ abriendo WhatsApp…';
  btn.style.background = '#A8672F';
  setTimeout(() => {
    btn.textContent = 'Quiero cotizar mi espacio';
    btn.style.background = '';
    this.reset();
  }, 3000);
});

/* ─── TESTIMONIOS (carrete de fotos) ─────────────
   Agrega capturas en images/testimonios/ como testimonio-1.jpg, testimonio-2.jpg, …
   Se cargan en orden hasta que falte un número. Si no hay ninguna, el carrete no se muestra. */
(function () {
  const track = document.getElementById('testi-track');
  if (!track) return;
  const MAX = 30;
  (function load(n) {
    if (n > MAX) return;
    const img = new Image();
    img.onload = () => {
      const fig = document.createElement('figure');
      fig.className = 'testi-item';
      img.alt = 'testimonio de cliente ' + n;
      img.loading = 'lazy';
      fig.appendChild(img);
      fig.addEventListener('click', () => { if (window.openSimpleLb) window.openSimpleLb(img.src); });
      track.appendChild(fig);
      document.getElementById('testi-reel').hidden = false;
      load(n + 1);
    };
    img.src = 'images/testimonios/testimonio-' + n + '.jpg';
  })(1);
})();

/* visor simple de una imagen (testimonios) */
(function () {
  const lb = document.getElementById('lb-simple');
  if (!lb) return;
  window.openSimpleLb = src => { lb.querySelector('img').src = src; lb.classList.add('on'); };
  lb.addEventListener('click', () => lb.classList.remove('on'));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') lb.classList.remove('on'); });
})();

/* ─── KITCHEN ASSEMBLY ANIMATION ───────────────── */
(function() {
  const galIntro   = document.getElementById('gal-intro');
  const galContent = document.getElementById('gallery-content');
  const kiCanvas   = document.getElementById('ki-canvas');
  const kiLabel    = document.getElementById('ki-label');
  if (!galIntro || !kiCanvas) return;

  let sc         = null;  /* Three.js scene state, set after first load */
  let rafId      = null;  /* current RAF handle                          */
  let threeReady = false;
  let threeLoading = false;

  /* ── UI helpers ── */
  function showOverlay() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    galIntro.classList.remove('hidden', 'gone');
    galContent.classList.remove('visible');
  }

  function revealGallery() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    galIntro.classList.add('hidden');
    galContent.classList.add('visible');
    setTimeout(() => galIntro.classList.add('gone'), 850);
  }

  /* ── Easing ── */
  function easeOutBack(t) {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }
  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }

  /* ── Reset scene for replay ── */
  function resetScene() {
    sc.baseCabs.forEach(m => {
      m.position.y = sc.DROP_FROM;
      m.children.forEach(h => h.scale.setScalar(0));
    });
    sc.counter.position.set(5.5, sc.countY, 0);
    sc.upperCabs.forEach(m => {
      m.position.y = sc.UPPER_DROP_FROM;
      m.children.forEach(h => h.scale.setScalar(0));
    });
    sc.splash.visible = false;
    sc.underLights.forEach(pl => { pl.intensity = 0; });
    sc.ambient.intensity = 0.85;
  }

  /* ── Animation tick (called fresh each play) ── */
  function startTick() {
    const { renderer, scene, camera, baseCabs, counter, upperCabs,
            splash, underLights, ambient,
            baseY, countY, upperY, DROP_FROM, UPPER_DROP_FROM } = sc;

    /* Extended timing — ~8s total animation */
    const steps = [
      { mesh: baseCabs[0], startT:    0, dur: 700, fromY: DROP_FROM,       toY: baseY,  ease: easeOutBack },
      { mesh: baseCabs[1], startT:  300, dur: 700, fromY: DROP_FROM,       toY: baseY,  ease: easeOutBack },
      { mesh: baseCabs[2], startT:  600, dur: 700, fromY: DROP_FROM,       toY: baseY,  ease: easeOutBack },
      { mesh: counter,     startT: 1550, dur: 900, fromX: 5.5,             toX: 0,      ease: easeOutCubic },
      { mesh: upperCabs[0],startT: 2700, dur: 680, fromY: UPPER_DROP_FROM, toY: upperY, ease: easeOutBack },
      { mesh: upperCabs[1],startT: 3020, dur: 680, fromY: UPPER_DROP_FROM, toY: upperY, ease: easeOutBack },
      { mesh: upperCabs[2],startT: 3340, dur: 680, fromY: UPPER_DROP_FROM, toY: upperY, ease: easeOutBack },
    ];

    let splashShown = false, doneAt = null;
    const T0 = performance.now();

    function tick(now) {
      const elapsed = now - T0;
      let allSettled = true;

      steps.forEach(step => {
        const t = Math.max(0, Math.min(1, (elapsed - step.startT) / step.dur));
        if (t < 1) allSettled = false;
        const p = step.ease(t);
        if (step.fromY !== undefined) step.mesh.position.y = step.fromY + (step.toY - step.fromY) * p;
        if (step.fromX !== undefined) step.mesh.position.x = step.fromX + (step.toX - step.fromX) * p;
      });

      /* Backsplash appears after upper cabs land */
      if (!splashShown && elapsed > 4100) { splashShown = true; splash.visible = true; }

      /* Handles pop in */
      const ht = Math.max(0, Math.min(1, (elapsed - 4250) / 500));
      [...baseCabs, ...upperCabs].forEach(c => c.children.forEach(h => h.scale.setScalar(easeOutBack(ht))));

      /* Under-cabinet warm glow */
      if (elapsed > 5200) {
        const lt = Math.min(1, (elapsed - 5200) / 900);
        underLights.forEach(pl => { pl.intensity = easeOutCubic(lt) * 1.1; });
        ambient.intensity = 0.85 + easeOutCubic(lt) * 0.25;
      }

      /* Label */
      if      (elapsed < 1550) kiLabel.textContent = 'colocando muebles base…';
      else if (elapsed < 2700) kiLabel.textContent = 'instalando encimera…';
      else if (elapsed < 4250) kiLabel.textContent = 'montando gabinetes altos…';
      else if (elapsed < 5200) kiLabel.textContent = 'terminando detalles…';
      else                     kiLabel.textContent = '✨ ¡lista tu cocina!';

      renderer.render(scene, camera);

      /* Reveal gallery ~1.5s after everything settles (≥ elapsed 6500) */
      if (allSettled && elapsed > 6500) {
        if (!doneAt) doneAt = now;
        if (now - doneAt > 1400) { revealGallery(); return; }
      }

      rafId = requestAnimationFrame(tick);
    }

    rafId = requestAnimationFrame(tick);
  }

  /* ── Main entry point ── */
  function playAnimation() {
    showOverlay();
    if (threeReady && sc) {
      resetScene();
      startTick();
    } else if (!threeLoading) {
      threeLoading = true;
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/three@0.158.0/build/three.min.js';
      s.onload = buildScene;
      s.onerror = revealGallery;
      document.head.appendChild(s);
    }
    /* else Three.js still loading — buildScene() will call startTick() */
  }

  /* ── Build Three.js scene (runs once, stores state in sc) ── */
  function buildScene() {
    try {
      const THREE = window.THREE;
      if (!THREE) { revealGallery(); return; }

      const W = kiCanvas.clientWidth  || 700;
      const H = kiCanvas.clientHeight || 340;
      kiCanvas.width  = W;
      kiCanvas.height = H;

      const renderer = new THREE.WebGLRenderer({ canvas: kiCanvas, antialias: true, alpha: false });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(W, H);
      renderer.setClearColor(0xF4F1EB, 1);
      renderer.shadowMap.enabled = true;

      const scene  = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(42, W / H, 0.1, 50);
      camera.position.set(0, 0.7, 6.2);
      camera.lookAt(0, -0.25, 0);

      const ambient = new THREE.AmbientLight(0xfff8f0, 0.85);
      scene.add(ambient);
      const sun = new THREE.DirectionalLight(0xfff0e0, 1.2);
      sun.position.set(2, 6, 5); sun.castShadow = true; scene.add(sun);
      const rim = new THREE.DirectionalLight(0xd4e8f0, 0.35);
      rim.position.set(-4, 3, -2); scene.add(rim);

      const underLights = [-1.07, 0, 1.07].map(x => {
        const pl = new THREE.PointLight(0xFFD080, 0, 1.8);
        pl.position.set(x, -0.12, 0.5); scene.add(pl); return pl;
      });

      /* ── Procedural wood grain texture ── */
      function makeWoodTex(rB, gB, bB, seed) {
        const sz = 256, cv = document.createElement('canvas');
        cv.width = cv.height = sz;
        const ctx = cv.getContext('2d');
        ctx.fillStyle = `rgb(${rB},${gB},${bB})`; ctx.fillRect(0, 0, sz, sz);
        const grd = ctx.createLinearGradient(0, 0, 0, sz);
        grd.addColorStop(0, 'rgba(255,255,255,.09)'); grd.addColorStop(1, 'rgba(0,0,0,.09)');
        ctx.fillStyle = grd; ctx.fillRect(0, 0, sz, sz);
        let s = seed;
        const rnd = () => { s = (s * 1664525 + 1013904223) & 0xffffffff; return (s >>> 0) / 4294967295; };
        const rG = Math.max(0, rB - 52), gG = Math.max(0, gB - 42), bG = Math.max(0, bB - 32);
        for (let i = 0; i < 50; i++) {
          const x = rnd() * sz, a = rnd() * 0.2 + 0.04, lw = rnd() * 1.6 + 0.3;
          ctx.strokeStyle = `rgba(${rG},${gG},${bG},${a.toFixed(3)})`; ctx.lineWidth = lw;
          ctx.beginPath(); ctx.moveTo(x, 0);
          for (let y = 0; y <= sz; y += 4)
            ctx.lineTo(x + Math.sin(y * 0.04 + rnd() * 0.6) * 4 + Math.sin(y * 0.011 + i) * 2, y);
          ctx.stroke();
        }
        for (let i = 0; i < 10; i++) {
          const x = rnd() * sz, a = rnd() * 0.1 + 0.02;
          ctx.strokeStyle = `rgba(${rG},${gG},${bG},${a.toFixed(3)})`; ctx.lineWidth = rnd() * 3 + 1;
          ctx.beginPath(); ctx.moveTo(x, 0);
          for (let y = 0; y <= sz; y += 6)
            ctx.lineTo(x + Math.sin(y * 0.025 + i * 0.8) * 6, y);
          ctx.stroke();
        }
        return new THREE.CanvasTexture(cv);
      }

      /* ── Procedural marble texture ── */
      function makeMarbleTex() {
        const sz = 512, cv = document.createElement('canvas');
        cv.width = cv.height = sz;
        const ctx = cv.getContext('2d');
        ctx.fillStyle = '#CEC7BC'; ctx.fillRect(0, 0, sz, sz);
        const grd = ctx.createLinearGradient(0, 0, sz, sz);
        grd.addColorStop(0, 'rgba(255,255,255,.12)'); grd.addColorStop(.5, 'rgba(0,0,0,.04)'); grd.addColorStop(1, 'rgba(255,255,255,.08)');
        ctx.fillStyle = grd; ctx.fillRect(0, 0, sz, sz);
        [
          [30,20,120,160,280,120,400,360,'rgba(168,160,150,.50)',2.2],
          [0,120,160,200,320,160,512,280,'rgba(145,137,129,.38)',1.2],
          [200,0,240,200,180,320,120,512,'rgba(182,175,165,.32)',2.8],
          [360,40,400,200,320,360,280,512,'rgba(152,145,136,.28)',1.0],
          [100,400,200,360,360,440,480,490,'rgba(192,186,178,.22)',1.6],
          [0,290,110,260,210,295,310,195,'rgba(158,150,142,.32)',0.8],
          [420,80,460,180,400,300,350,420,'rgba(140,132,124,.20)',1.4],
        ].forEach(([x1,y1,cx1,cy1,cx2,cy2,x2,y2,color,w]) => {
          ctx.strokeStyle = color; ctx.lineWidth = w;
          ctx.beginPath(); ctx.moveTo(x1,y1); ctx.bezierCurveTo(cx1,cy1,cx2,cy2,x2,y2); ctx.stroke();
          ctx.lineWidth = w * 0.35;
          ctx.strokeStyle = color.replace(/[\d.]+\)$/, v => (parseFloat(v) * 0.45).toFixed(2) + ')');
          ctx.beginPath(); ctx.moveTo(x1+5,y1+5); ctx.bezierCurveTo(cx1+5,cy1+5,cx2+5,cy2+5,x2+5,y2+5); ctx.stroke();
        });
        return new THREE.CanvasTexture(cv);
      }

      const texBase  = makeWoodTex(212, 174, 120, 12345);
      const texUpper = makeWoodTex(196, 156, 104, 67890);
      const texMrbl  = makeMarbleTex();

      function solidMat(hex) { return new THREE.MeshLambertMaterial({ color: hex }); }
      function texMat(tex)    { return new THREE.MeshLambertMaterial({ map: tex }); }
      function cabinetMats(woodTex, topHex, sideHex) {
        return [solidMat(sideHex), solidMat(sideHex), solidMat(topHex), solidMat(sideHex), texMat(woodTex), solidMat(sideHex)];
      }
      function makeBox(w, h, d, mats) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
        mesh.castShadow = mesh.receiveShadow = true; return mesh;
      }
      function addHandle(parent, w, h, depth) {
        const handle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.022, 0.022, w * 0.36, 8), solidMat(0xC8923A)
        );
        handle.rotation.z = Math.PI / 2;
        handle.position.set(0, -h * 0.15, depth / 2 + 0.025);
        handle.castShadow = true; parent.add(handle);
      }

      const FLOOR = -1.35;
      const BW=1.0, BH=0.80, BD=0.56, CW=3.14, CH=0.07, CD=0.60, UW=1.0, UH=0.60, UD=0.38;
      const baseY  = FLOOR + BH / 2;
      const countY = FLOOR + BH + CH / 2;
      const upperY = countY + CH / 2 + 0.42 + UH / 2;
      const XS = [-1.07, 0, 1.07];
      const DROP_FROM       = baseY  + 4.2;
      const UPPER_DROP_FROM = upperY + 4.2;

      const floorM = new THREE.Mesh(new THREE.PlaneGeometry(9, 5), solidMat(0xD0C8BC));
      floorM.rotation.x = -Math.PI / 2; floorM.position.y = FLOOR; floorM.receiveShadow = true; scene.add(floorM);
      const bwM = new THREE.Mesh(new THREE.PlaneGeometry(9, 4), solidMat(0xEFECE6));
      bwM.position.set(0, 0.65, -1.2); scene.add(bwM);

      const baseCabs = XS.map(x => {
        const m = makeBox(BW, BH, BD, cabinetMats(texBase, 0xC4A070, 0xBE9868));
        m.position.set(x, DROP_FROM, 0); addHandle(m, BW, BH, BD); scene.add(m); return m;
      });

      const counterMats = [solidMat(0xB8B0A5), solidMat(0xB8B0A5), texMat(texMrbl), solidMat(0xB8B0A5), solidMat(0xB8B0A5), solidMat(0xB8B0A5)];
      const counter = makeBox(CW, CH, CD, counterMats);
      counter.position.set(5.5, countY, 0); scene.add(counter);

      const upperCabs = XS.map(x => {
        const m = makeBox(UW, UH, UD, cabinetMats(texUpper, 0xB08858, 0xA87848));
        m.position.set(x, UPPER_DROP_FROM, 0); addHandle(m, UW, UH, UD); scene.add(m); return m;
      });

      const splash = makeBox(CW + 0.06, 0.42, 0.04, Array(6).fill(solidMat(0xE6E0D8)));
      splash.position.set(0, countY + CH / 2 + 0.21, -CD / 2 + 0.02);
      splash.visible = false; scene.add(splash);

      /* Store state for reset on replay */
      sc = { renderer, scene, camera, ambient, underLights,
             baseCabs, counter, upperCabs, splash,
             baseY, countY, upperY, DROP_FROM, UPPER_DROP_FROM };
      threeReady = true;
      threeLoading = false;
      startTick();
    } catch(e) { revealGallery(); }
  }

  /* ── Click any [href="#galeria"] link → play/replay animation ── */
  document.querySelectorAll('a[href="#galeria"]').forEach(link => {
    link.addEventListener('click', () => setTimeout(playAnimation, 80));
  });

  /* ── Scroll fallback: trigger on first scroll into view ── */
  const galSection = document.getElementById('galeria');
  const io = new IntersectionObserver(entries => {
    if (entries[0].isIntersecting && !threeReady && !threeLoading) {
      io.disconnect();
      playAnimation();
    }
  }, { threshold: 0.1 });
  io.observe(galSection);
})();
