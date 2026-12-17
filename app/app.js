// Ketan Duggal paintings app: home, vault, studio, viewing room, install and offline support.
const CONTACT_EMAIL = 'ketanduggal2k11@gmail.com';

const ERAS = {
  phase1: { num: '01', years: '2011–2013', title: 'Raw Roots', short: 'Raw Roots', cover: 'complex-agony-2011',
    note: 'My first canvases, painted in the Birla School art room and my home studio in Pilani. Raw emotion, deep shadows and my first leap into abstraction.' },
  phase2: { num: '02', years: '2014–2017', title: 'Bold Strokes', short: 'Bold Strokes', cover: 'trying-and-being-2014',
    note: 'My boldest, most social years. I came back to the canvas in 2014 with a whole new style and painted through all of it, first in Pilani and then in New Delhi.' },
  phase3: { num: '03', years: '2020–Present', title: 'Second Wind', short: 'Second Wind', cover: 'study-of-balance-2020',
    note: 'I started painting again in Australia, then came home to Pilani. Oil, resin, collage and street pop now sit side by side.' }
};
// The same six works the website's 3D rotunda shows.
const ROTUNDA = [18, 1, 17, 19, 16, 20];
const VIEWS = ['home', 'vault', 'studio'];

const $ = id => document.getElementById(id);
const track = $('track'), viewer = $('viewer'), info = $('info'), grid = $('grid');
let paintings = [], era = 'all', view = 'home';
let list = [], current = -1, slidesFor = null;

init();

async function init() {
  setupTheme();
  paintings = await (await fetch('paintings.json')).json();
  $('statWorks').textContent = paintings.length;
  renderRotunda();
  renderEraRail();
  renderRecent();
  renderChips();
  renderGrid();
  setupVip();
  setupWall();
  setupAlerts();
  route(false);
  setupInstall();
  registerWorker();
  startDust();
}

// ---------- Theme (light gallery by default, like the website) ----------

function setupTheme() {
  const saved = store('theme');
  setTheme(saved || 'light');
  $('themeBtn').onclick = () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    store('theme', next);
  };
}

function setTheme(t) {
  document.documentElement.dataset.theme = t;
  $('themeBtn').textContent = t === 'dark' ? 'Light' : 'Dark';
  $('themeColor').content = t === 'dark' ? '#08080a' : '#f7f6f2';
}

// ---------- Navigation between Home, Vault and Studio ----------

document.addEventListener('click', ev => {
  const go = ev.target.closest('[data-go]');
  if (!go) return;
  ev.preventDefault();
  show(go.dataset.go);
});

function show(name, opts = {}) {
  if (!VIEWS.includes(name)) name = 'home';
  const changed = name !== view;
  view = name;
  VIEWS.forEach(v => $('view-' + v).classList.toggle('active', v === name));
  document.querySelectorAll('.tab').forEach(t => t.dataset.go === name ? t.setAttribute('aria-current', 'page') : t.removeAttribute('aria-current'));
  if (!opts.keepHash) history.replaceState(null, '', name === 'home' ? location.pathname : '#' + name);
  if (changed || opts.top) window.scrollTo({ top: 0 });
}

function route(push) {
  // Back from the wall view: stay in the viewing room, on the painting the wall view ended on.
  if (!$('wallview').hidden && !history.state?.wall) {
    closeWall();
    if (current >= 0) return;
  }
  const hash = location.hash.slice(1);
  if (VIEWS.includes(hash) || !hash) {
    if (current >= 0) closeViewer();
    show(hash || 'home', { keepHash: true });
    return;
  }
  const p = paintings.find(x => x.slug === hash);
  if (p) openPainting(paintings, paintings.indexOf(p), push);
}
window.addEventListener('popstate', () => route(false));

$('toDrop').onclick = () => $('drop-section').scrollIntoView({ behavior: 'smooth' });

// ---------- Home ----------

function renderRotunda() {
  const works = ROTUNDA.map(id => paintings.find(p => p.id === id)).filter(Boolean);
  $('cylinder').innerHTML = works.map((p, i) => `
    <button class="rot-card" style="--angle:${i * 360 / works.length}deg;--r:${clamp(p.images[0].h / p.images[0].w, 0.4, 1.4).toFixed(3)}" data-id="${p.id}" aria-label="${esc(p.title)}, ${p.year}">
      <img src="img/thumb/${p.images[0].file}" alt="" draggable="false">
      <span class="rot-tag"><b>${esc(p.title)}</b><span>${p.year} // ${mediumWord(p)}</span></span>
    </button>`).join('');

  const stage = $('rotunda'), cyl = $('cylinder');
  let angle = 0, velocity = 0.12, dragging = false, startX = 0, startAngle = 0, moved = 0, visible = true;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(stage);
  (function spin() {
    if (!dragging && visible && view === 'home' && current < 0 && !still) angle -= velocity;
    cyl.style.transform = `rotateX(-4deg) rotateY(${angle}deg)`;
    requestAnimationFrame(spin);
  })();

  stage.addEventListener('pointerdown', e => {
    dragging = true; moved = 0; startX = e.clientX; startAngle = angle;
  });
  addEventListener('pointermove', e => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    moved = Math.max(moved, Math.abs(dx));
    angle = startAngle + dx * 0.4;
  });
  addEventListener('pointerup', () => { dragging = false; });
  addEventListener('pointercancel', () => { dragging = false; });
  stage.addEventListener('click', e => {
    const card = e.target.closest('.rot-card');
    if (!card || moved > 8) return;
    const i = paintings.findIndex(p => p.id === +card.dataset.id);
    openPainting(paintings, i, true);
  });
}

function renderEraRail() {
  $('eraRail').innerHTML = Object.entries(ERAS).map(([id, e]) => {
    const cover = paintings.find(p => p.slug === e.cover);
    const count = paintings.filter(p => p.phase === id).length;
    return `
      <button class="panel era-card" data-era="${id}">
        <div class="cover"><img src="img/thumb/${cover.images[0].file}" alt="" loading="lazy"></div>
        <div class="body">
          <span class="era-label">Era ${e.num} // ${e.years}</span>
          <h3>${esc(e.title)}</h3>
          <p>${esc(e.note)}</p>
          <span class="meta count"><b>${String(count).padStart(2, '0')}</b> works →</span>
        </div>
      </button>`;
  }).join('');
  $('eraRail').onclick = ev => {
    const card = ev.target.closest('.era-card');
    if (!card) return;
    setEra(card.dataset.era);
    show('vault', { top: true });
  };
}

function renderRecent() {
  const recent = [...paintings].sort((a, b) => b.year - a.year || b.id - a.id).slice(0, 7);
  $('recentRail').innerHTML = recent.map(p => `
    <button class="art-card mini" data-id="${p.id}" aria-label="${esc(p.title)}, ${p.year}">
      <div class="frame"><div class="canvas"><img src="img/thumb/${p.images[0].file}" alt="" loading="lazy"></div></div>
      <div class="caption"><h3>${esc(p.title)}</h3><span>${p.year}</span></div>
    </button>`).join('');
  $('recentRail').onclick = ev => {
    const b = ev.target.closest('.art-card');
    if (b) openPainting(recent, recent.findIndex(p => p.id === +b.dataset.id), true);
  };
}

// The form service often takes a long time to answer even though the email is already on its way,
// so after a few seconds without an answer the sign-up counts as sent. Only a clear refusal
// or a failed connection counts as an error. Same rule as the website.
const FORM_WAIT_MS = 5000;

// Inner Circle sign-up goes to the website's existing Netlify form ("vault-pass").
function setupVip() {
  const form = $('vipForm'), msg = $('vipMsg'), btn = $('vipSubmit');
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    msg.textContent = '';
    if (!$('vipFirst').value.trim() || !$('vipLast').value.trim()) return (msg.textContent = 'Add your first and last name.');
    if (!$('vipEmail').validity.valid || !$('vipEmail').value) return (msg.textContent = 'Add a valid email address.');
    if (!$('vipConsent').checked) return (msg.textContent = 'Tick the box so I can email you.');
    btn.disabled = true;
    btn.textContent = 'Sending…';
    try {
      // A form service from config.js (works on any host), or Netlify Forms when none is set.
      const url = (self.APP_CONFIG || {}).signupUrl;
      const data = new FormData(form);
      data.set('_subject', 'New Vault Pass request');
      const sent = (url
        ? fetch(url, { method: 'POST', headers: { Accept: 'application/json' }, body: data })
        : fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(data).toString() })
      ).then(async res => {
        let json = {};
        if (url) try { json = JSON.parse(await res.text()); } catch (e) {}
        if (!res.ok || String(json.success) === 'false') throw new Error(json.message || `form service replied ${res.status}`);
      });
      await Promise.race([sent, new Promise(r => setTimeout(r, FORM_WAIT_MS))]);
      $('drop').classList.add('done');
      showVaultPop($('vipFirst').value);
      // Behind the pop-up, bring the confirmation line into view for when it clears.
      $('drop').querySelector('.vip-done').scrollIntoView({ block: 'center' });
    } catch (e) {
      const why = e.message || 'network error';
      msg.textContent = navigator.onLine ? `That didn’t go through (${why}). Please try again in a moment.` : 'You’re offline. Connect and try again.';
    } finally {
      btn.disabled = false;
      btn.textContent = 'Request Vault Pass';
    }
  });
}

// Vault Pass confirmation: a pop-art card bursts in, then clears itself after a few seconds.
// The same pop-up lives in the website and the app; keep the two in step.
const VAULT_POP_MS = 4200;
function showVaultPop(firstName) {
  const old = document.querySelector('.vp-overlay');
  if (old) old.remove();
  const name = String(firstName || '').trim().split(/\s+/)[0];
  const title = 'You’re in!';
  const pop = document.createElement('div');
  pop.className = 'vp-overlay';
  pop.setAttribute('role', 'status');
  pop.setAttribute('aria-live', 'polite');
  pop.style.setProperty('--vp-run', (VAULT_POP_MS - 300) + 'ms');
  pop.innerHTML =
    '<div class="vp-stage">' +
      '<div class="vp-burst" aria-hidden="true"><i class="vp-b1"></i><i class="vp-b2"></i></div>' +
      '<div class="vp-bits" aria-hidden="true"></div>' +
      '<div class="vp-card">' +
        '<button type="button" class="vp-close" aria-label="Close">&times;</button>' +
        '<div class="vp-stamp" aria-hidden="true"><svg viewBox="0 0 52 52"><path d="M13 27l9 9 17-19"/></svg></div>' +
        '<span class="vp-badge">Vault Pass requested</span>' +
        '<p class="vp-title"><span class="vp-sr">' + title + '</span>' +
          Array.from(title).map((c, i) => '<span aria-hidden="true" style="--i:' + i + '">' + (c === ' ' ? '&nbsp;' : c) + '</span>').join('') +
        '</p>' +
        '<p class="vp-text"></p>' +
        '<div class="vp-timer" aria-hidden="true"><i></i></div>' +
      '</div>' +
    '</div>';
  const text = pop.querySelector('.vp-text');
  text.append('Welcome to the Inner Circle' + (name ? ', ' : '. '));
  if (name) {
    const who = document.createElement('strong');
    who.textContent = name + '.';
    text.append(who, ' ');
  }
  text.append('Your drop pass and vault access will reach your inbox before release.');

  let timer;
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  const close = () => {
    if (pop.classList.contains('vp-out')) return;
    clearTimeout(timer);
    document.removeEventListener('keydown', onKey);
    pop.classList.add('vp-out');
    setTimeout(() => pop.remove(), 650);
  };
  pop.addEventListener('click', close);
  document.addEventListener('keydown', onKey);
  document.body.appendChild(pop);

  // Confetti (rupee notes, leaves, dots, stars) flies out from behind the card and stays on screen.
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const card = pop.querySelector('.vp-card');
    const bits = pop.querySelector('.vp-bits');
    const halfW = card.offsetWidth / 2, halfH = card.offsetHeight / 2;
    const maxX = innerWidth / 2 - 16, maxY = innerHeight / 2 - 16;
    const spread = innerWidth > 700 ? 150 : 90;
    const kinds = ['note', 'leaf', 'dot', 'star', 'note amber', 'leaf rose', 'dot pink', 'dot yellow'];
    const count = 20;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.3;
      const cos = Math.cos(a), sin = Math.sin(a);
      const edge = Math.min(halfW / (Math.abs(cos) || 1e-6), halfH / (Math.abs(sin) || 1e-6));
      const d = edge + 26 + Math.random() * spread;
      const dx = Math.max(-maxX, Math.min(maxX, cos * d));
      const dy = Math.max(-maxY, Math.min(maxY, sin * d));
      const r = Math.random() * 540 - 270;
      const bit = document.createElement('i');
      bit.className = 'vp-bit ' + kinds[i % kinds.length];
      bits.appendChild(bit);
      const timing = { duration: 2300, delay: 250 + Math.random() * 150, fill: 'both' };
      bit.animate([
        { offset: 0, transform: 'translate(-50%, -50%) translate(0px, 0px) rotate(0deg) scale(0.2)', easing: 'cubic-bezier(0.12, 0.75, 0.3, 1)' },
        { offset: 0.5, transform: `translate(-50%, -50%) translate(${dx}px, ${dy}px) rotate(${r}deg) scale(1)`, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' },
        { offset: 1, transform: `translate(-50%, -50%) translate(${dx}px, ${dy + 130}px) rotate(${r * 1.7}deg) scale(0.9)` }
      ], timing);
      bit.animate([{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], timing);
    }
  }
  timer = setTimeout(close, VAULT_POP_MS);
  if (navigator.vibrate) navigator.vibrate([14, 60, 14]);
}

// ---------- Vault ----------

function renderChips() {
  const chips = [['all', 'All works']].concat(Object.entries(ERAS).map(([id, e]) => [id, `${e.num} // ${e.short}`]));
  $('chips').innerHTML = chips.map(([id, label]) => `<button class="chip" data-era="${id}" aria-pressed="${id === era}">${label}</button>`).join('');
  $('chips').onclick = ev => {
    const chip = ev.target.closest('.chip');
    if (chip && chip.dataset.era !== era) { setEra(chip.dataset.era); scrollTo({ top: 0, behavior: 'smooth' }); }
  };
}

function setEra(id) {
  era = id;
  document.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', c.dataset.era === era));
  document.querySelector(`.chip[data-era="${era}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest' });
  renderGrid();
}

function vaultList() {
  return era === 'all' ? paintings : paintings.filter(p => p.phase === era);
}

function renderGrid() {
  const shown = vaultList();
  const intro = $('eraIntro');
  if (era === 'all') intro.hidden = true;
  else {
    const e = ERAS[era];
    intro.hidden = false;
    intro.innerHTML = `<span class="era-label">Era ${e.num} // ${e.years}</span><h3>${esc(e.title)}</h3><p>${esc(e.note)}</p>`;
  }
  const cards = shown.map((p, i) => `
    <button class="art-card" data-i="${i}" style="animation-delay:${Math.min(i, 6) * 50}ms" aria-label="${esc(p.title)}, ${p.year}">
      <div class="canvas${p.images.length > 1 ? ' multi' : ''}">
        ${p.images.map(img => {
          const tag = `<img src="img/thumb/${img.file}" width="${img.w}" height="${img.h}" alt=""
            loading="${i < 4 ? 'eager' : 'lazy'}" decoding="async" data-loading>`;
          return p.images.length > 1 ? `<span>${tag}</span>` : tag;
        }).join('')}
      </div>
      <div class="caption"><h3>${esc(p.title)}</h3><span>${p.year}</span></div>
      <div class="details"><span>${esc(mediumShort(p))}</span><span>${esc(shortSize(p))}</span></div>
    </button>`);
  // Fill the shortest column next, so works read left to right in date order.
  const cols = Array.from({ length: columnCount() }, () => ({ h: 0, html: '' }));
  shown.forEach((p, i) => {
    const col = cols.reduce((a, b) => (b.h < a.h - 0.01 ? b : a));
    const img = p.images[0];
    col.h += img.h / img.w / (p.images.length > 1 ? 3 : 1) + 0.35;
    col.html += cards[i];
  });
  grid.innerHTML = cols.map(c => `<div class="col">${c.html}</div>`).join('');
  grid.dataset.cols = cols.length;
  grid.querySelectorAll('img').forEach(img => {
    if (img.complete) img.removeAttribute('data-loading');
    else img.onload = img.onerror = () => img.removeAttribute('data-loading');
  });
  grid.onclick = ev => {
    const card = ev.target.closest('.art-card');
    if (card) openPainting(shown, +card.dataset.i, true);
  };
}

function columnCount() {
  // As on the site: 1 column on phones, 2 below 1024px, 3 above.
  return innerWidth >= 1024 ? 3 : innerWidth >= 640 ? 2 : 1;
}
addEventListener('resize', () => { if (+grid.dataset.cols !== columnCount()) renderGrid(); });

// ---------- Viewing room ----------

function buildSlides() {
  if (slidesFor === list) return;
  slidesFor = list;
  track.innerHTML = list.map(p => `
    <div class="slide">
      <div class="stage${p.images.length > 1 ? ' multi' : ''}">
        ${p.images.map(img => `<img src="img/thumb/${img.file}" data-large="img/large/${img.file}"
          alt="${esc(p.title)}" draggable="false">`).join('')}
      </div>
    </div>`).join('');
  track.querySelectorAll('.stage').forEach(attachZoom);
}

function openPainting(source, i, push) {
  if (i < 0) return;
  list = source;
  current = -1;
  buildSlides();
  document.body.classList.add('viewing');
  viewer.classList.add('open');
  viewer.classList.remove('clean');
  track.scrollLeft = i * track.clientWidth;
  setCurrent(i);
  if (push) history.pushState({ viewer: true }, '', '#' + list[i].slug);
  $('closeBtn').focus({ preventScroll: true });
}

function closeViewer() {
  viewer.classList.remove('open');
  document.body.classList.remove('viewing');
  resetZoom(track.children[current]);
  current = -1;
}

$('closeBtn').onclick = () => {
  if (history.state?.viewer) history.back();
  else { closeViewer(); show(view); }
};

function setCurrent(i) {
  i = Math.max(0, Math.min(list.length - 1, i));
  if (i === current) return;
  if (current >= 0) resetZoom(track.children[current]);
  current = i;
  const p = list[i], e = ERAS[p.phase];
  $('count').textContent = `${String(i + 1).padStart(2, '0')} // ${String(list.length).padStart(2, '0')}`;
  $('vEra').textContent = `Era ${e.num} // ${e.title}`;
  $('vTitle').textContent = p.title;
  $('vYear').textContent = p.year;
  $('vMedium').textContent = p.medium;
  $('vSize').textContent = p.dimensions;
  $('vOrigin').textContent = p.origin;
  $('vStatus').textContent = p.status || '';
  $('vStatusRow').hidden = !p.status;
  $('vStory').textContent = p.story;
  info.classList.remove('expanded');
  $('storyBtn').textContent = 'The story';
  $('storyBtn').setAttribute('aria-expanded', 'false');
  // Sold, private-collection and unavailable paintings cannot be acquired.
  const inquire = $('inquireBtn'), closedLabel = p.available === false ? 'Not available' : (p.status || ''), available = !closedLabel;
  inquire.textContent = available ? 'Inquire acquisition' : closedLabel;
  inquire.classList.toggle('unavailable', !available);
  if (available) inquire.href = inquiryLink(p);
  else inquire.removeAttribute('href');
  $('prevBtn').style.visibility = i > 0 ? 'visible' : 'hidden';
  $('nextBtn').style.visibility = i < list.length - 1 ? 'visible' : 'hidden';
  if (history.state?.viewer && location.hash.slice(1) !== p.slug) history.replaceState({ viewer: true }, '', '#' + p.slug);
  // Swap in the full-size image for this painting and its neighbours.
  for (let j = i - 1; j <= i + 1; j++) {
    track.children[j]?.querySelectorAll('img[data-large]').forEach(img => {
      const big = new Image();
      big.onload = () => { img.src = big.src; };
      big.src = img.dataset.large;
      img.removeAttribute('data-large');
    });
  }
}

let scrollTimer;
track.addEventListener('scroll', () => {
  clearTimeout(scrollTimer);
  scrollTimer = setTimeout(() => setCurrent(Math.round(track.scrollLeft / track.clientWidth)), 60);
}, { passive: true });
addEventListener('resize', () => { if (current >= 0) track.scrollLeft = current * track.clientWidth; });

function go(step) {
  track.scrollTo({ left: (current + step) * track.clientWidth, behavior: 'smooth' });
}
$('prevBtn').onclick = () => go(-1);
$('nextBtn').onclick = () => go(1);
document.addEventListener('keydown', ev => {
  if (current < 0) return;
  if (!$('wallview').hidden) {
    if (ev.key === 'ArrowLeft') stepWall(-1);
    else if (ev.key === 'ArrowRight') stepWall(1);
    else if (ev.key === 'Escape') $('wvClose').click();
    return;
  }
  if (ev.key === 'ArrowLeft') go(-1);
  else if (ev.key === 'ArrowRight') go(1);
  else if (ev.key === 'Escape') $('closeBtn').click();
});

$('storyBtn').onclick = () => {
  const open = info.classList.toggle('expanded');
  $('storyBtn').textContent = open ? 'Hide story' : 'The story';
  $('storyBtn').setAttribute('aria-expanded', open);
};

// ---------- Pinch, double-tap and pan zoom ----------

const MAX_ZOOM = 5;

function attachZoom(stage) {
  const z = stage._zoom = { s: 1, x: 0, y: 0 };
  let start = null, lastTap = 0, tapTimer = null, moved = false;

  const origin = () => {
    const r = stage.parentElement.getBoundingClientRect();
    return { left: r.left + stage.offsetLeft, top: r.top + stage.offsetTop };
  };
  const point = (t, o) => ({ x: t.clientX - o.left, y: t.clientY - o.top });

  stage.addEventListener('touchstart', ev => {
    moved = false;
    const o = origin();
    if (ev.touches.length === 2) {
      ev.preventDefault();
      const a = point(ev.touches[0], o), b = point(ev.touches[1], o);
      start = { kind: 'pinch', o, d: dist(a, b), mid: midpoint(a, b), ...z };
    } else if (ev.touches.length === 1 && z.s > 1) {
      start = { kind: 'pan', o, p: point(ev.touches[0], o), ...z };
    }
  }, { passive: false });

  stage.addEventListener('touchmove', ev => {
    moved = true;
    if (!start) return;
    ev.preventDefault();
    if (start.kind === 'pinch' && ev.touches.length >= 2) {
      const a = point(ev.touches[0], start.o), b = point(ev.touches[1], start.o);
      const s = clamp(start.s * dist(a, b) / start.d, 1, MAX_ZOOM);
      const mid = midpoint(a, b);
      setZoom(stage, s, mid.x - (start.mid.x - start.x) * s / start.s, mid.y - (start.mid.y - start.y) * s / start.s, false);
    } else if (start.kind === 'pan' && ev.touches.length === 1) {
      const p = point(ev.touches[0], start.o);
      setZoom(stage, z.s, start.x + p.x - start.p.x, start.y + p.y - start.p.y, false);
    }
  }, { passive: false });

  stage.addEventListener('touchend', ev => {
    if (ev.touches.length === 0) start = null;
    else if (ev.touches.length === 1 && z.s > 1) {
      const o = origin();
      start = { kind: 'pan', o, p: point(ev.touches[0], o), ...z };
    }
    if (z.s < 1.05 && z.s !== 1) resetZoom(stage.parentElement);
    if (moved || ev.changedTouches.length !== 1 || ev.touches.length) return;
    const now = Date.now();
    if (now - lastTap < 300) {
      clearTimeout(tapTimer);
      lastTap = 0;
      ev.preventDefault();
      toggleZoom(stage, point(ev.changedTouches[0], origin()));
    } else {
      lastTap = now;
      tapTimer = setTimeout(() => viewer.classList.toggle('clean'), 300);
    }
  });

  // Mouse: double-click to zoom, drag to pan.
  stage.addEventListener('dblclick', ev => { toggleZoom(stage, point(ev, origin())); });
  stage.addEventListener('mousedown', ev => {
    if (z.s === 1) return;
    ev.preventDefault();
    const o = origin(), p0 = point(ev, o), x0 = z.x, y0 = z.y;
    const move = e => { const p = point(e, o); setZoom(stage, z.s, x0 + p.x - p0.x, y0 + p.y - p0.y, false); };
    const up = () => { removeEventListener('mousemove', move); removeEventListener('mouseup', up); };
    addEventListener('mousemove', move);
    addEventListener('mouseup', up);
  });
}

function toggleZoom(stage, p) {
  const z = stage._zoom;
  if (z.s > 1) return setZoom(stage, 1, 0, 0, true);
  const s = 2.5;
  setZoom(stage, s, p.x - p.x * s, p.y - p.y * s, true);
}

function setZoom(stage, s, x, y, animate) {
  const z = stage._zoom, w = stage.clientWidth, h = stage.clientHeight;
  // Keep the zoomed painting covering the frame, so it can't be dragged off screen.
  z.s = s;
  z.x = clamp(x, w - w * s, 0);
  z.y = clamp(y, h - h * s, 0);
  stage.style.transition = animate ? 'transform 0.35s cubic-bezier(0.16, 1, 0.3, 1)' : 'none';
  stage.style.transform = s === 1 ? '' : `translate(${z.x}px, ${z.y}px) scale(${s})`;
  stage.classList.toggle('zoomed', s > 1);
  track.classList.toggle('locked', s > 1);
  if (s > 1) viewer.classList.add('clean');
}

function resetZoom(slide) {
  const stage = slide?.querySelector('.stage');
  if (stage && stage._zoom.s !== 1) setZoom(stage, 1, 0, 0, false);
}

// ---------- Share and inquire ----------

function paintingUrl(p) {
  return location.href.split('#')[0] + '#' + p.slug;
}

$('shareBtn').onclick = async () => {
  const p = list[current];
  const data = { title: `${p.title} (${p.year}), Ketan Duggal`, text: `${p.title} (${p.year}) by Ketan Duggal`, url: paintingUrl(p) };
  try {
    if (navigator.share) return await navigator.share(data);
    await navigator.clipboard.writeText(data.url);
    toast('Link copied');
  } catch (e) {
    if (e.name !== 'AbortError') toast('Could not share this painting');
  }
};

function inquiryLink(p) {
  const subject = `Inquiry: ${p.title} (${p.year})`;
  const body = `Hello Ketan,\n\nI'm interested in "${p.title}" (${p.year}, ${p.medium}, ${p.dimensions}).\n\n${paintingUrl(p)}\n\nName:\nPhone:\n`;
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

// ---------- Gold dust behind the hero, as on the website ----------

function startDust() {
  const canvas = $('dust'), ctx = canvas.getContext('2d');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let w, h, dots = [], visible = true;
  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    dots = Array.from({ length: Math.round(w * h / 9000) }, () => ({
      x: Math.random() * w, y: Math.random() * h, r: Math.random() * 1.8 + 0.6,
      vy: -(Math.random() * 0.25 + 0.05), vx: (Math.random() - 0.5) * 0.15, a: Math.random() * 0.5 + 0.25
    }));
  };
  resize();
  addEventListener('resize', resize);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);
  (function frame() {
    if (visible && view === 'home' && current < 0) {
      const rgb = getComputedStyle(document.documentElement).getPropertyValue('--dust-rgb').trim();
      ctx.clearRect(0, 0, w, h);
      for (const d of dots) {
        d.x += d.vx; d.y += d.vy;
        if (d.y < -4) { d.y = h + 4; d.x = Math.random() * w; }
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${rgb}, ${d.a})`;
        ctx.fill();
      }
    }
    requestAnimationFrame(frame);
  })();
}

// ---------- See it on your wall, to scale ----------
// Real room photos, measured with perspective: the floor planks' vanishing point gives the horizon,
// the sofa legs and the sofa's known width (or the gallery bench's height) give the scale.
// pxPerCm is photo pixels per centimetre on the wall right behind the sofa (or the gallery wall),
// so every painting is drawn at its true size next to the sofa or the visitors.
const ROOMS = {
  living: { label: 'Living room', img: 'room-living.jpg', w: 2829, h: 3579, pxPerCm: 5.228, sofaTop: 2331, left: 716, right: 2132, floor: 2851,
    tone: 'brightness(0.97) saturate(0.96)', light: [0.55, 0.32] },
  living2: { label: 'Lounge', img: 'room-living2.jpg', w: 2850, h: 3428, pxPerCm: 5.812, sofaTop: 2182, left: 761, right: 2098, floor: 2721,
    tone: 'brightness(0.95) saturate(0.95)', light: [0.5, 0.3] },
  gallery: { label: 'Gallery', img: 'room-gallery.jpg', w: 1800, h: 2400, pxPerCm: 2.115, centreX: 845, centreY: 1390, left: 370, right: 1292, floor: 1891,
    people: { img: 'room-gallery-people.webp', x: 540, y: 1309, w: 652, h: 308 },
    tone: 'brightness(0.99) saturate(0.97)', light: [0.5, 0.22] }
};
const OLD_REFS = { sofa: 'living', person: 'gallery' };
let wallIndex = -1, wallRef = OLD_REFS[store('wallRef')] || store('wallRef') || 'living';
if (!ROOMS[wallRef]) wallRef = 'living';

// Real size in cm, width and height. The stated sizes don't always list width first,
// so the orientation word (or, failing that, the photo) decides which side is the long one.
function realSize(p) {
  const [a, b] = (p.dimensions.match(/\d+(\.\d+)?/g) || ['60', '60']).map(Number);
  const long = Math.max(a, b), short = Math.min(a, b);
  const img = p.images[0], label = p.dimensions.toLowerCase();
  if (label.includes('square')) return { w: long, h: long };
  const tall = label.includes('portrait') || (!/landscape|panorama/.test(label) && img.h > img.w);
  return tall ? { w: short, h: long } : { w: long, h: short };
}

function wallLayout(p) {
  const size = realSize(p);
  if (p.images.length === 1) return { panels: [size], gap: 0, w: size.w, h: size.h };
  // Triptych: the stated size is per panel.
  const panel = { w: size.w, h: size.h }, gap = 6;
  return { panels: p.images.map(() => panel), gap, w: panel.w * p.images.length + gap * (p.images.length - 1), h: panel.h };
}

function setupWall() {
  $('wallBtn').onclick = openWall;
  $('wvClose').onclick = () => {
    if (history.state?.wall) history.back();
    else closeWall();
  };
  $('wvPrev').onclick = () => stepWall(-1);
  $('wvNext').onclick = () => stepWall(1);
  document.querySelectorAll('[data-ref]').forEach(b => b.onclick = () => {
    wallRef = b.dataset.ref;
    store('wallRef', wallRef);
    renderWall();
  });
  // Swipe left or right on the room to change painting.
  let x0 = null;
  const scene = $('wvScene');
  scene.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  scene.addEventListener('touchend', e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 50) stepWall(dx < 0 ? 1 : -1);
  });
  addEventListener('resize', () => { if (!$('wallview').hidden) renderWall(); });
}

function openWall() {
  if (current < 0) return;
  wallIndex = current;
  $('wallview').hidden = false;
  history.pushState({ viewer: true, wall: true }, '', location.hash);
  // Fetch the other rooms quietly so switching is instant.
  Object.values(ROOMS).forEach(r => { new Image().src = 'img/rooms/' + r.img; });
  renderWall();
  $('wvClose').focus({ preventScroll: true });
}

// Back to the viewing room, on whichever painting the wall view ended on.
function closeWall() {
  if ($('wallview').hidden) return;
  $('wallview').hidden = true;
  if (current >= 0 && wallIndex !== current) {
    track.scrollLeft = wallIndex * track.clientWidth;
    setCurrent(wallIndex);
  }
  wallIndex = -1;
}

function stepWall(step) {
  const i = clamp(wallIndex + step, 0, list.length - 1);
  if (i === wallIndex) return;
  wallIndex = i;
  renderWall();
}

function renderWall() {
  const p = list[wallIndex], art = wallLayout(p), room = ROOMS[wallRef];
  document.querySelectorAll('[data-ref]').forEach(b => b.setAttribute('aria-pressed', b.dataset.ref === wallRef));
  $('wvTitle').textContent = p.title;
  $('wvYear').textContent = p.year;
  $('wvNote').textContent = (p.images.length > 1
    ? `${p.images.length} panels, ${art.panels[0].w} × ${art.panels[0].h} cm each`
    : `${art.w} × ${art.h} cm`) + ' · shown at real size';
  $('wvPrev').style.visibility = wallIndex > 0 ? 'visible' : 'hidden';
  $('wvNext').style.visibility = wallIndex < list.length - 1 ? 'visible' : 'hidden';

  // Where the painting hangs, in photo pixels: about 22 cm above the sofa back,
  // or centred 145 cm above the floor in the gallery (museum height).
  const k = room.pxPerCm, pw = art.w * k, ph = art.h * k;
  let ax, ay;
  if (room.sofaTop) {
    ax = (room.left + room.right) / 2 - pw / 2;
    ay = room.sofaTop - 22 * k - ph;
  } else {
    ax = room.centreX - pw / 2;
    ay = room.centreY - ph / 2;
  }

  // One fixed camera per room and screen size: wide enough to show the whole sofa (or bench),
  // so the room never zooms between paintings and only the painting changes size.
  const scene = $('wvScene'), W = scene.clientWidth, H = scene.clientHeight;
  const topSafe = document.querySelector('.wv-bar').offsetHeight + 8;
  // Room for the caption at the bottom: fixed, so a long title never moves the room.
  const botSafe = W < 700 ? 110 : 96;
  const span = room.right - room.left, cx = room.sofaTop ? (room.left + room.right) / 2 : room.centreX;
  const tallTop = room.sofaTop ? room.sofaTop - 150 * k : room.centreY - 75 * k;
  const boxB = room.floor + 0.04 * span;
  const cover = Math.max(W / room.w, H / room.h);
  // Phones: camera close to the sofa (its arms run off the edges, visitors fill the frame) so the
  // painting reads big and the wall isn't empty; laptops: the whole sofa. The camera stays fixed per
  // room, so the painting and the sofa always keep their true sizes against each other.
  const phone = W < 700;
  const z = phone
    ? Math.max(cover, Math.min(W / (span * (room.sofaTop ? 0.58 : 0.55)), (W - 16) / (152 * k))) // widest work (150 cm) still fits
    : Math.max(cover, Math.min(W / (span * 1.16), (H - topSafe - botSafe) / (boxB - tallTop)));
  let tx = clamp(W / 2 - cx * z, W - room.w * z, 0);
  // Centre the tallest painting plus sofa in the free space; slide down only if a painting would reach the top bar.
  let ty = phone ? topSafe + (H - topSafe - botSafe - (boxB - tallTop) * z) / 2 - tallTop * z : H - botSafe - boxB * z;
  ty = Math.max(ty, topSafe + 6 - ay * z);
  ty = clamp(ty, H - room.h * z, 0);
  tx = clamp(tx, -ax * z + 8, W - (ax + pw) * z - 8);
  const S = v => v * z; // photo pixels -> screen pixels
  const cm = v => v * k * z;

  // The painting: a stretched canvas on the wall, lit like the room, with a soft shadow below.
  const big = cm(art.panels[0].w) * (devicePixelRatio || 1) > 560;
  const shadow = `box-shadow: ${cm(0.25)}px ${cm(0.5)}px ${cm(0.7)}px rgba(20, 14, 8, 0.34), ${cm(0.8)}px ${cm(2.6)}px ${cm(4.5)}px rgba(20, 14, 8, 0.2)`;
  const [lx, ly] = room.light;
  const panels = p.images.map((img, i) => `<span style="width:${cm(art.panels[i].w)}px;height:${cm(art.panels[i].h)}px;${shadow}">
    <img src="img/${big ? 'large' : 'thumb'}/${img.file}" alt="${i ? '' : esc(p.title)}" style="filter:${room.tone}">
    <i class="wv-light" style="background:radial-gradient(120% 120% at ${lx * 100}% ${ly * 100}%, rgba(255,255,255,0.07), rgba(0,0,0,0) 55%, rgba(0,0,0,0.12))"></i></span>`).join('');

  $('wvStage').innerHTML = `
    <img class="wv-room" src="img/rooms/${room.img}" alt="" style="left:${tx}px;top:${ty}px;width:${S(room.w)}px;height:${S(room.h)}px">
    <div class="wv-art" style="left:${tx + S(ax)}px;top:${ty + S(ay)}px;gap:${cm(art.gap)}px">${panels}</div>
    ${room.people ? `<img class="wv-room" src="img/rooms/${room.people.img}" alt="" style="left:${tx + S(room.people.x)}px;top:${ty + S(room.people.y)}px;width:${S(room.people.w)}px;height:${S(room.people.h)}px;z-index:2">` : ''}`;
}

// ---------- Drop alerts (Firebase Cloud Messaging) ----------

const FIREBASE_SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
const ALERT_TEXT = {
  off: ['Turn on drop alerts', 'Turn on', 'Get a phone notification the moment a drop goes live.'],
  on: ['Drop alerts on ✓', 'On ✓', 'You will get a notification when a drop goes live. Tap again to turn alerts off.'],
  busy: ['Turning on…', '…', 'Your phone will ask if the app can send notifications.'],
  blocked: ['Alerts blocked', 'Blocked', 'Notifications are blocked for this app. Allow them in your browser or phone settings, then come back.'],
  'ios-install': ['Turn on drop alerts', 'Turn on', 'On iPhone, add the app to your Home Screen first (Share, then Add to Home Screen), then turn alerts on from there.'],
  'not-ready': ['Drop alerts coming soon', 'Soon', 'Phone alerts switch on once the app is live.'],
  unsupported: ['Alerts not available', 'Not here', 'This browser can’t show notifications. Try Chrome, or the app from your Home Screen on iPhone.']
};
let alertState = 'off', fcm = null;

function alertsStatus() {
  const cfg = self.APP_CONFIG || {};
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (!cfg.firebase || !cfg.vapidKey) return 'not-ready';
  if (ios && !standalone) return 'ios-install';
  if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) return 'unsupported';
  if (Notification.permission === 'denied') return 'blocked';
  return Notification.permission === 'granted' && store('alerts') === 'on' ? 'on' : 'off';
}

function showAlerts(state) {
  alertState = state;
  const [big, small, note] = ALERT_TEXT[state];
  document.querySelectorAll('[data-alerts]').forEach(b => {
    b.textContent = b.classList.contains('pill') ? small : big;
    b.setAttribute('aria-pressed', state === 'on');
    b.disabled = state === 'busy';
  });
  document.querySelectorAll('[data-alerts-note]').forEach(n => { n.textContent = note; });
}

function setupAlerts() {
  showAlerts(alertsStatus());
  document.querySelectorAll('[data-alerts]').forEach(b => b.onclick = toggleAlerts);
  // Keep the token fresh and show drops that arrive while the app is open.
  if (alertState === 'on') {
    const refresh = () => alertsToken().catch(e => console.warn('Drop alerts:', e));
    'requestIdleCallback' in window ? requestIdleCallback(refresh, { timeout: 8000 }) : setTimeout(refresh, 4000);
  }
}

async function toggleAlerts() {
  if (alertState === 'on') {
    try { const { msg, messaging } = await firebaseMessaging(); await msg.deleteToken(messaging); } catch (e) { /* turned off locally either way */ }
    store('alerts', 'off');
    showAlerts('off');
    return toast('Drop alerts are off');
  }
  if (alertState === 'ios-install') {
    $('iosHint').classList.add('show');
    return toast('Add the app to your Home Screen first');
  }
  if (alertState !== 'off') return toast(ALERT_TEXT[alertState][2]);

  showAlerts('busy');
  try {
    if (await Notification.requestPermission() !== 'granted') return showAlerts(alertsStatus());
    await alertsToken();
    store('alerts', 'on');
    showAlerts('on');
    toast('Drop alerts are on');
  } catch (e) {
    console.warn('Drop alerts:', e);
    showAlerts(alertsStatus());
    toast('Could not turn on alerts. Try again.');
  }
}

async function alertsToken() {
  const { msg, messaging, reg } = await firebaseMessaging();
  const token = await msg.getToken(messaging, { vapidKey: self.APP_CONFIG.vapidKey, serviceWorkerRegistration: reg });
  // Handy for "Send test message" in the Firebase console.
  console.info('Drop alerts token:', token);
  return token;
}

// Firebase loads only when someone uses alerts. Its worker lives in push/ so it
// never collides with the offline worker that controls the rest of the app.
function firebaseMessaging() {
  fcm ||= (async () => {
    const reg = await navigator.serviceWorker.register('push/firebase-messaging-sw.js', { scope: 'push/' });
    const [core, msg] = await Promise.all([import(FIREBASE_SDK + 'firebase-app.js'), import(FIREBASE_SDK + 'firebase-messaging.js')]);
    const messaging = msg.getMessaging(core.initializeApp(self.APP_CONFIG.firebase));
    msg.onMessage(messaging, payload => toast(payload.notification?.title || 'A new drop is live'));
    return { msg, messaging, reg };
  })().catch(e => { fcm = null; throw e; });
  return fcm;
}

// ---------- Install and offline ----------

function setupInstall() {
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (standalone) return;

  let deferred;
  addEventListener('beforeinstallprompt', ev => {
    ev.preventDefault();
    deferred = ev;
    $('installBtn').hidden = false;
  });
  $('installBtn').onclick = async () => {
    if (!deferred) return;
    deferred.prompt();
    await deferred.userChoice;
    deferred = null;
    $('installBtn').hidden = true;
  };
  addEventListener('appinstalled', () => { $('installBtn').hidden = true; });

  // iPhone and iPad have no install prompt, so show a one-time hint instead.
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios && !store('iosHintDismissed')) {
    setTimeout(() => $('iosHint').classList.add('show'), 5000);
    $('iosHintClose').onclick = () => { $('iosHint').classList.remove('show'); store('iosHintDismissed', '1'); };
  }
}

async function registerWorker() {
  if (!('serviceWorker' in navigator)) return;
  try {
    await navigator.serviceWorker.register('sw.js');
    const reg = await navigator.serviceWorker.ready;
    // Once the page is idle, fetch the full-size images so every painting works offline.
    const warm = () => reg.active?.postMessage('cache-large');
    'requestIdleCallback' in window ? requestIdleCallback(warm, { timeout: 8000 }) : setTimeout(warm, 4000);
  } catch (e) { /* offline support is a bonus; the app works without it */ }
}

// ---------- Helpers ----------

function mediumWord(p) {
  const m = p.medium.toLowerCase();
  if (m.includes('resin')) return 'Resin';
  if (m.includes('collage')) return 'Collage';
  if (m.includes('mixed')) return 'Mixed';
  if (m.includes('acrylic')) return 'Acrylic';
  return 'Oil';
}
function mediumShort(p) { return p.medium.replace(/\s*\(.*\)$/, '').replace(/ paint/i, '').replace(/ on canvas/i, ''); }
function shortSize(p) { return p.dimensions.replace(/\s*\(.*\)$/, '').replace(' each', ''); }
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
function midpoint(a, b) { return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
function store(k, v) {
  try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch (e) { return null; }
}
let toastTimer;
function toast(msg) {
  $('toast').textContent = msg;
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), 2000);
}
