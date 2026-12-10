// Sistem Pub digitalni meni
// Čita listove iz Google tabele (gviz CSV). Ako tabela nije dostupna,
// prikazuje poslednji meni sačuvan u pregledaču, pa data/menu.json.
{
  'use strict';

  const CFG = window.MENU_CONFIG || {};
  const TABS = CFG.tabs || [];
  const CACHE_KEY = 'sistempub-menu-v1';
  const LANG_KEY = 'sistempub-lang';

  const T = {
    sr: {
      loading: 'Učitavanje menija…',
      empty: 'Meni trenutno nije dostupan. Pitajte konobara.',
      currency: 'din',
      note: 'Sve cene su u dinarima.',
      offline: 'Prikazan je poslednji sačuvan meni.',
      address: 'Adresa', hours: 'Radno vreme', phone: 'Telefon', wifi: 'Wi-Fi šifra',
      cats: 'Kategorije',
      search: 'Pretraži meni', clear: 'Obriši pretragu',
      results: 'Rezultati pretrage',
      none: (q) => 'Nema stavki za „' + q + '“.', noneHint: 'Probaj drugu reč ili obriši pretragu.'
    },
    en: {
      loading: 'Loading menu…',
      empty: 'The menu is not available right now. Please ask your waiter.',
      currency: 'RSD',
      note: 'All prices are in Serbian dinars (RSD).',
      offline: 'Showing the last saved menu.',
      address: 'Address', hours: 'Opening hours', phone: 'Phone', wifi: 'Wi-Fi password',
      cats: 'Categories',
      search: 'Search the menu', clear: 'Clear search',
      results: 'Search results',
      none: (q) => 'Nothing matches “' + q + '”.', noneHint: 'Try another word or clear the search.'
    }
  };

  // Nazivi kolona u tabeli, posle uklanjanja kvačica, razmaka i zagrada
  const COLS = {
    kategorija: 'cat', kategorijaen: 'catEn',
    naziv: 'name', naziven: 'nameEn',
    opis: 'desc', opisen: 'descEn',
    kolicina: 'qty', cenarsd: 'price', cena: 'price',
    imanastanju: 'stock'
  };

  const $ = (s) => document.querySelector(s);
  const menuEl = $('#menu');
  const catsEl = $('#cats');
  const footEl = $('#foot');
  const qEl = $('#q');
  const qxEl = $('#qx');

  const state = { data: null, source: '', lang: 'sr', q: '', tab: CFG.defaultTab || (TABS[0] && TABS[0].key) };

  const esc = (v) => String(v == null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]/g, '');

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* bez memorije */ } }
  };

  // ---------- Podaci ----------

  function parseCSV(text) {
    const rows = [];
    let row = [], f = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; }
        else f += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
      else if (c !== '\r') f += c;
    }
    if (f || row.length) { row.push(f); rows.push(row); }
    return rows;
  }

  function rowsToObjects(rows) {
    const head = rows[0] || [];
    return rows.slice(1).map((r) => {
      const o = {};
      head.forEach((h, i) => { o[h] = r[i]; });
      return o;
    });
  }

  function parsePrice(v) {
    if (typeof v === 'number') return Math.round(v);
    const s = String(v || '').trim().replace(/[.,]\d{1,2}$/, '');
    const n = parseInt(s.replace(/[^\d]/g, ''), 10);
    return Number.isFinite(n) ? n : null;
  }

  // Pretvara red iz tabele u stavku menija; vraća null za prazne i skrivene redove
  function toItem(obj) {
    const it = {};
    Object.keys(obj).forEach((k) => {
      const key = COLS[norm(k)];
      if (key) it[key] = String(obj[k] == null ? '' : obj[k]).trim();
    });
    if (!it.name || !it.cat) return null;
    const stock = norm(it.stock);
    if (stock === 'ne' || stock === 'no' || stock === 'false') return null;
    it.price = parsePrice(it.price);
    return it;
  }

  function buildData(raw) {
    const out = {};
    TABS.forEach((t) => {
      const list = (raw[t.sheet] || []).map(toItem).filter(Boolean);
      const cats = [];
      const byCat = new Map();
      list.forEach((it) => {
        let c = byCat.get(it.cat);
        if (!c) { c = { sr: it.cat, en: it.catEn || it.cat, items: [] }; byCat.set(it.cat, c); cats.push(c); }
        // Isti naziv i opis u susednim redovima = jedna stavka sa više količina
        const last = c.items[c.items.length - 1];
        if (last && last.name === it.name && last.desc === (it.desc || '')) {
          last.variants.push({ qty: it.qty || '', price: it.price });
        } else {
          c.items.push({
            name: it.name, nameEn: it.nameEn || '', desc: it.desc || '', descEn: it.descEn || '',
            variants: [{ qty: it.qty || '', price: it.price }]
          });
        }
      });
      out[t.key] = cats;
    });
    return out;
  }

  const hasItems = (raw) => TABS.some((t) => (raw[t.sheet] || []).some((o) => toItem(o)));

  async function fetchSheet(sheet) {
    const url = 'https://docs.google.com/spreadsheets/d/' + encodeURIComponent(CFG.sheetId) +
      '/gviz/tq?tqx=out:csv&headers=1&sheet=' + encodeURIComponent(sheet) +
      '&_=' + Math.floor(Date.now() / 60000);
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 8000);
    try {
      const res = await fetch(url, { signal: ctl.signal, cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const text = await res.text();
      if (/^\s*</.test(text)) throw new Error('Tabela nije javna');
      return rowsToObjects(parseCSV(text));
    } finally {
      clearTimeout(timer);
    }
  }

  async function loadRaw() {
    if (CFG.sheetId) {
      try {
        const lists = await Promise.all(TABS.map((t) => fetchSheet(t.sheet)));
        const raw = {};
        TABS.forEach((t, i) => { raw[t.sheet] = lists[i]; });
        if (hasItems(raw)) {
          store.set(CACHE_KEY, JSON.stringify(raw));
          return { raw, source: 'live' };
        }
      } catch (e) {
        console.warn('[meni] Google tabela nije dostupna:', e.message);
      }
    }
    const cached = store.get(CACHE_KEY);
    if (cached) {
      try { return { raw: JSON.parse(cached), source: 'cache' }; } catch (e) { /* oštećeno */ }
    }
    if (window.MENU_SNAPSHOT) return { raw: window.MENU_SNAPSHOT, source: 'snapshot' };
    try {
      const res = await fetch('data/menu.json', { cache: 'no-cache' });
      if (res.ok) return { raw: await res.json(), source: 'snapshot' };
    } catch (e) { /* nema fajla */ }
    return { raw: null, source: '' };
  }

  // ---------- Prikaz ----------

  const L = () => T[state.lang];
  const pick = (sr, en) => (state.lang === 'en' && en ? en : sr);
  const fmtPrice = (p) => (p == null ? '' : p.toLocaleString('sr-RS'));

  function priceHTML(p) {
    if (p == null) return '';
    return '<span class="pr">' + esc(fmtPrice(p)) + '<small>' + esc(L().currency) + '</small></span>';
  }

  function itemHTML(it) {
    const name = pick(it.name, it.nameEn);
    const desc = pick(it.desc, it.descEn);
    const v = it.variants;
    let html = '<li class="item' + (v.length > 1 ? ' multi' : '') + '">';
    if (v.length === 1) {
      html += '<div class="line"><span class="nm">' + esc(name) +
        (v[0].qty ? '<span class="q">' + esc(v[0].qty) + '</span>' : '') +
        '</span><span class="lead"></span>' + priceHTML(v[0].price) + '</div>';
      if (desc) html += '<p class="ds">' + esc(desc) + '</p>';
    } else {
      html += '<div class="nm">' + esc(name) + '</div>';
      if (desc) html += '<p class="ds">' + esc(desc) + '</p>';
      html += v.map((x) => '<div class="line sub"><span class="q">' + esc(x.qty || '') +
        '</span><span class="lead"></span>' + priceHTML(x.price) + '</div>').join('');
    }
    return html + '</li>';
  }

  function render() {
    document.documentElement.lang = state.lang;
    document.querySelectorAll('.lang button').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.lang === state.lang));
    });
    document.querySelectorAll('.tabs button').forEach((b) => {
      const t = TABS.find((x) => x.key === b.dataset.tab);
      if (t && t.label) b.textContent = t.label[state.lang] || t.label.sr;
      b.setAttribute('aria-selected', String(b.dataset.tab === state.tab));
    });
    catsEl.setAttribute('aria-label', L().cats);
    qEl.placeholder = L().search;
    qEl.setAttribute('aria-label', L().search);
    qxEl.setAttribute('aria-label', L().clear);
    qxEl.hidden = !state.q;
    document.body.classList.toggle('searching', !!state.q);

    if (!state.data) {
      catsEl.innerHTML = '';
      menuEl.innerHTML = '<p class="state">' + esc(state.source === 'loading' ? L().loading : L().empty) + '</p>';
      renderFoot();
      return;
    }

    if (state.q) { renderSearch(); renderFoot(); return; }

    const cats = state.data[state.tab] || [];
    catsEl.innerHTML = cats.map((c, i) =>
      '<button type="button" data-target="c' + i + '">' + esc(pick(c.sr, c.en)) + '</button>').join('');
    menuEl.innerHTML = cats.length
      ? cats.map((c, i) => panelHTML('c' + i, pick(c.sr, c.en), c.items)).join('') +
        (CFG.sheetId && state.source !== 'live' ? '<p class="notice">' + esc(L().offline) + '</p>' : '')
      : '<p class="state">' + esc(L().empty) + '</p>';
    renderFoot();
    watchCats();
  }

  function panelHTML(id, title, items) {
    return '<section class="cat" id="' + id + '" aria-label="' + esc(title) + '"><h2 class="plate">' + esc(title) +
      '</h2><ul class="items">' + items.map(itemHTML).join('') + '</ul></section>';
  }

  // Pretraga kroz oba lista; radi i bez kvačica (sljiva nalazi Šljiva)
  function renderSearch() {
    const words = norm(state.q.replace(/\s+/g, ' ')) ? state.q.split(/\s+/).map(norm).filter(Boolean) : [];
    const groups = [];
    TABS.forEach((t) => {
      (state.data[t.key] || []).forEach((c) => {
        const hay = (it) => norm([it.name, it.nameEn, it.desc, it.descEn, c.sr, c.en].join(' '));
        const hits = c.items.filter((it) => { const h = hay(it); return words.every((w) => h.includes(w)); });
        if (hits.length) groups.push({ title: pick(c.sr, c.en), items: hits });
      });
    });
    catsEl.innerHTML = '';
    menuEl.innerHTML = groups.length
      ? groups.map((g, i) => panelHTML('r' + i, g.title, g.items)).join('')
      : '<p class="state"><strong>' + esc(L().none(state.q.trim())) + '</strong>' + esc(L().noneHint) + '</p>';
  }

  function swapIn() {
    menuEl.classList.remove('swap');
    void menuEl.offsetWidth;
    menuEl.classList.add('swap');
  }

  function renderFoot() {
    const i = CFG.info || {};
    const l = L();
    let h = '<p>' + esc(l.note) + '</p>';
    if (i.address) {
      h += '<p><strong>' + esc(l.address) + ':</strong> ' +
        (i.mapsUrl ? '<a href="' + esc(i.mapsUrl) + '" target="_blank" rel="noopener">' + esc(i.address) + '</a>' : esc(i.address)) + '</p>';
    }
    const hours = pick(i.hours, i.hoursEn);
    if (hours) h += '<p><strong>' + esc(l.hours) + ':</strong> ' + esc(hours) + '</p>';
    if (i.phone) {
      h += '<p><strong>' + esc(l.phone) + ':</strong> <a href="tel:' + esc(i.phone.replace(/[^\d+]/g, '')) + '">' + esc(i.phone) + '</a></p>';
    }
    if (i.wifi) h += '<p><strong>' + esc(l.wifi) + ':</strong> ' + esc(i.wifi) + '</p>';
    const soc = [];
    if (i.instagram) soc.push('<a href="' + esc(i.instagram) + '" target="_blank" rel="noopener">Instagram</a>');
    if (i.facebook) soc.push('<a href="' + esc(i.facebook) + '" target="_blank" rel="noopener">Facebook</a>');
    if (soc.length) h += '<div class="soc">' + soc.join('') + '</div>';
    footEl.innerHTML = h;
  }

  // Označava kategoriju čija je ploča stigla do vrha, ispod trake kategorija
  let activeId = '';
  let lockUntil = 0;
  let ticking = false;

  function setActiveCat(id) {
    if (id === activeId) return;
    activeId = id;
    let active = null;
    catsEl.querySelectorAll('button').forEach((b) => {
      const on = b.dataset.target === id;
      b.classList.toggle('on', on);
      if (on) active = b;
    });
    if (active) {
      const left = active.offsetLeft - (catsEl.clientWidth - active.offsetWidth) / 2;
      catsEl.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
    }
  }

  function updateActive() {
    ticking = false;
    if (Date.now() < lockUntil) return;
    const secs = menuEl.querySelectorAll('.cat');
    if (!secs.length || state.q) return;
    // linija malo ispod trake: ploča je aktivna tek kad pređe tu liniju
    const base = catsEl.getBoundingClientRect().bottom + 40;
    // pri dnu stranice kratke kategorije ne mogu da stignu do vrha, pa se linija
    // postepeno spušta i uključuje ih redom kako gost skroluje dalje
    const vh = window.innerHeight;
    const left = document.documentElement.scrollHeight - vh - window.scrollY;
    const zone = vh * 0.6;
    const line = left < zone ? base + (1 - Math.max(0, left) / zone) * (vh - 120 - base) : base;
    let current = secs[0].id;
    secs.forEach((sec) => { if (sec.getBoundingClientRect().top <= line) current = sec.id; });
    setActiveCat(current);
  }

  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(updateActive); }
  }, { passive: true });

  function watchCats() {
    activeId = '';
    lockUntil = 0;
    const first = menuEl.querySelector('.cat');
    if (first) updateActive();
  }

  // ---------- Događaji ----------

  // Dodir na logo pokreće mehanizam: veliki zupčanik (19 zubaca) ide u smeru kazaljke,
  // mali (21 zub) suprotno, brzinom kao da su spojeni. Svaki dodir doda 3 zupca.
  const logoEl = $('#logo');
  if (logoEl) {
    const big = logoEl.querySelector('.gear-big');
    const small = logoEl.querySelector('.gear-small');
    const STEP = 360 / 19 * 3;
    let angle = -STEP;
    const apply = () => {
      big.style.transform = 'rotate(' + angle + 'deg)';
      small.style.transform = 'rotate(' + (-angle * 19 / 21) + 'deg)';
    };
    // pri otvaranju menija zupčanici se okrenu zajedno sa logom
    big.style.transition = small.style.transition = 'none';
    apply();
    requestAnimationFrame(() => requestAnimationFrame(() => {
      big.style.transition = small.style.transition = '';
      angle = 0;
      apply();
    }));
    const spin = () => { angle += STEP; apply(); };
    logoEl.addEventListener('click', spin);
    logoEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); spin(); }
    });
  }

  function setTab(key, scroll) {
    if (!TABS.some((t) => t.key === key)) return;
    state.tab = key;
    if (state.q) { state.q = ''; qEl.value = ''; }
    if (location.hash !== '#' + key) history.replaceState(null, '', '#' + key);
    render();
    swapIn();
    if (scroll) {
      const top = catsEl.getBoundingClientRect().top + window.scrollY;
      if (window.scrollY > top) window.scrollTo({ top: top });
    }
  }

  document.querySelector('.tabs').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-tab]');
    if (b) setTab(b.dataset.tab, true);
  });

  document.querySelector('.lang').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-lang]');
    if (!b || !T[b.dataset.lang]) return;
    state.lang = b.dataset.lang;
    store.set(LANG_KEY, state.lang);
    render();
  });

  catsEl.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-target]');
    if (!b) return;
    const sec = document.getElementById(b.dataset.target);
    if (!sec) return;
    // posle klika ostaje označena izabrana kategorija dok se stranica ne zaustavi
    lockUntil = Date.now() + 1200;
    setActiveCat(sec.id);
    sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  let qTimer = 0;
  qEl.addEventListener('input', () => {
    clearTimeout(qTimer);
    qTimer = setTimeout(() => {
      const was = !!state.q;
      state.q = qEl.value.trim() ? qEl.value : '';
      render();
      if (was !== !!state.q) swapIn();
    }, 120);
  });
  qEl.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { qEl.value = ''; qEl.dispatchEvent(new Event('input')); }
    if (e.key === 'Enter') qEl.blur();
  });
  qxEl.addEventListener('click', () => {
    qEl.value = '';
    state.q = '';
    render();
    swapIn();
    qEl.focus();
  });

  // ručno pomeranje prekida zaključavanje posle klika
  ['wheel', 'touchmove', 'keydown'].forEach((ev) => {
    window.addEventListener(ev, () => { if (lockUntil) lockUntil = 0; }, { passive: true });
  });

  window.addEventListener('hashchange', () => {
    const k = location.hash.slice(1);
    if (k && k !== state.tab) setTab(k, false);
  });

  // ---------- Start ----------

  const params = new URLSearchParams(location.search);
  const wantLang = params.get('lang') || store.get(LANG_KEY) || CFG.defaultLang || 'sr';
  state.lang = T[wantLang] ? wantLang : 'sr';
  const hashTab = location.hash.slice(1);
  if (TABS.some((t) => t.key === hashTab)) state.tab = hashTab;

  state.source = 'loading';
  render();

  loadRaw().then(({ raw, source }) => {
    state.source = source;
    state.data = raw ? buildData(raw) : null;
    render();
  });
}
