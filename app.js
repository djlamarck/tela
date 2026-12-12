const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const QUALITY_PREF = ['hd', '720p', 'hd+', '1080p', 'uhd', '4k', '360p', '480p', 'sd'];

const state = {
  tab: localStorage.getItem('tab') || 'live',
  cat: localStorage.getItem('cat') || '',
  q: '', data: null, favs: [], hls: null,
  opened: null, current: -1, tried: new Set(), recovered: false,
  stalls: 0, lastStart: 0, lastProgress: 0
};

const CacheBustingLoader = (() => {
  const Base = window.Hls && Hls.DefaultConfig && Hls.DefaultConfig.loader;
  if (!Base || typeof Base !== 'function') return null;
  try {
    return class extends Base {
      load(context, config, callbacks) {
        if (context && (context.type === 'manifest' || context.type === 'level')) {
          try {
            const u = new URL(context.url, location.href);
            u.searchParams.set('_t', Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
            context.url = u.href;
          } catch (e) {}
        }
        super.load(context, config, callbacks);
      }
    };
  } catch (e) {
    return null;
  }
})();

function loadFavs() {
  let raw = [];
  try { raw = JSON.parse(localStorage.getItem('favs') || '[]'); } catch (e) {}
  const ids = [];
  for (const x of raw) {
    if (typeof x === 'string') ids.push(x);
    else if (x && x.id) ids.push(x.id);
  }
  state.favs = [...new Set(ids)];
}

function saveFavs() {
  localStorage.setItem('favs', JSON.stringify(state.favs));
}

function isFav(id) {
  return state.favs.includes(id);
}

function catName(id) {
  const c = state.data && state.data.categories.find(x => x.id === id);
  return c ? c.n : 'Outros';
}

function chanLabel(ch) {
  if (!ch.cat || !ch.cat.length) return 'Outros';
  return catName(ch.cat[0]);
}

function pickDefault(streams) {
  for (const q of QUALITY_PREF) {
    const i = streams.findIndex(s => (s.q || '') === q);
    if (i >= 0) return i;
  }
  return 0;
}

async function init() {
  bind();
  try {
    const r = await fetch('data/veloplay.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error(r.status);
    state.data = await r.json();
  } catch (e) {
    $('#status').textContent = 'Falha ao carregar os canais. Recarregue.';
    return;
  }
  if (!['live', 'fav'].includes(state.tab)) state.tab = 'live';
  loadFavs();
  buildCategories();
  setTab(state.tab);
}

function buildCategories() {
  const chs = state.data.channels;
  const counts = new Map();
  let outros = 0;
  for (const c of chs) {
    if (!c.cat || !c.cat.length) outros++;
    for (const id of c.cat || []) counts.set(id, (counts.get(id) || 0) + 1);
  }
  const opts = [`<option value="">Todos (${chs.length})</option>`];
  for (const c of state.data.categories) {
    opts.push(`<option value="${esc(c.id)}">${esc(c.n)} (${counts.get(c.id) || 0})</option>`);
  }
  if (outros) opts.push(`<option value="__none">Outros (${outros})</option>`);
  $('#category').innerHTML = opts.join('');
  $('#category').value = state.cat;
  if ($('#category').value !== state.cat) {
    state.cat = '';
    $('#category').value = '';
  }
}

function currentItems() {
  const all = state.data.channels;
  const q = norm(state.q.trim());
  if (q) return all.filter(c => norm(c.n).includes(q));
  if (state.tab === 'fav') {
    return state.favs.map(id => all.find(c => c.id === id)).filter(Boolean);
  }
  if (!state.cat) return all;
  if (state.cat === '__none') return all.filter(c => !c.cat || !c.cat.length);
  return all.filter(c => (c.cat || []).includes(state.cat));
}

function render() {
  if (!state.data) return;
  const items = currentItems();
  const q = state.q.trim();
  const word = items.length === 1 ? 'canal' : 'canais';
  if (q) {
    $('#status').textContent = `${items.length} ${word} para “${q}”`;
  } else if (state.tab === 'fav') {
    $('#status').textContent = items.length ? `${items.length} favorito${items.length === 1 ? '' : 's'}` : 'Nenhum favorito ainda. Toque na estrela dentro do player.';
  } else if (state.cat) {
    $('#status').textContent = `${items.length} ${word} · ${state.cat === '__none' ? 'Outros' : catName(state.cat)}`;
  } else {
    $('#status').textContent = `${items.length} ${word} ao vivo`;
  }
  $('#grid').innerHTML = items.map(cardHTML).join('');
  syncStar();
}

function cardHTML(c) {
  const ini = esc((c.n || '?').trim().charAt(0).toUpperCase());
  const logo = c.l ? `<img loading="lazy" src="${esc(c.l)}" alt="" onerror="this.remove()">` : '';
  const pill = isFav(c.id) ? '<span class="pill">★</span>' : '';
  const q = c.s && c.s[0] && c.s[0].q ? c.s[0].q.toUpperCase() : 'AO VIVO';
  return `<article class="card${isFav(c.id) ? ' fav' : ''}" data-id="${esc(c.id)}">
    <div class="thumb">${logo}<span class="ini">${ini}</span>${pill}<span class="live"><i></i>${esc(q)}</span></div>
    <div class="nm">${esc(c.n)}</div>
    <div class="sub">${esc(chanLabel(c))}</div>
  </article>`;
}

function bind() {
  $('#q').addEventListener('input', e => {
    state.q = e.target.value;
    render();
  });
  $('#category').addEventListener('change', e => {
    state.cat = e.target.value;
    state.q = '';
    $('#q').value = '';
    localStorage.setItem('cat', state.cat);
    if (state.tab !== 'live') setTab('live');
    else render();
  });
  $('#tabs').addEventListener('click', e => {
    const b = e.target.closest('button[data-tab]');
    if (b) setTab(b.dataset.tab);
  });
  $('#grid').addEventListener('click', e => {
    const card = e.target.closest('.card');
    if (!card) return;
    const ch = state.data.channels.find(c => c.id === card.dataset.id);
    if (ch) play(ch);
  });
  $('#close').addEventListener('click', closePlayer);
  $('#player').addEventListener('click', e => {
    if (e.target.id === 'player') closePlayer();
  });
  $('#full').addEventListener('click', toggleFullscreen);
  $('#fav').addEventListener('click', toggleFav);
  $('#servers').addEventListener('click', e => {
    const b = e.target.closest('button[data-i]');
    if (!b || !state.opened) return;
    const i = +b.dataset.i;
    state.tried = new Set();
    state.recovered = false;
    state.stalls = 0;
    start(i);
  });
  $('#video').addEventListener('playing', () => {
    state.lastProgress = Date.now();
    $('#spinner').classList.remove('on');
    $('#video-msg').style.display = 'none';
  });
  $('#video').addEventListener('waiting', () => {
    if (state.opened) $('#spinner').classList.add('on');
  });
  $('#video').addEventListener('timeupdate', () => {
    state.lastProgress = Date.now();
  });
  setInterval(checkStall, 4000);
  $('#video').addEventListener('error', () => {
    if (state.opened && !state.hls) fallback();
  });
  for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) {
    document.addEventListener(ev, syncFullIcon);
  }
  for (const ev of ['webkitbeginfullscreen', 'webkitendfullscreen']) {
    $('#video').addEventListener(ev, syncFullIcon);
  }
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && state.opened) closePlayer();
  });
}

function setTab(tab) {
  state.tab = tab;
  state.q = '';
  $('#q').value = '';
  localStorage.setItem('tab', tab);
  for (const b of document.querySelectorAll('#tabs button[data-tab]')) {
    b.classList.toggle('on', b.dataset.tab === tab);
  }
  render();
}

function play(ch) {
  state.opened = ch;
  state.tried = new Set();
  state.recovered = false;
  state.stalls = 0;
  state.lastStart = 0;
  state.lastProgress = 0;
  $('#player-title').textContent = ch.n;
  $('#player').classList.remove('hidden');
  $('#servers').innerHTML = ch.s.length > 1
    ? ch.s.map((s, i) => `<button data-i="${i}" class="${i === pickDefault(ch.s) ? 'on' : ''}">${esc((s.q || 'Servidor').toUpperCase())}</button>`).join('')
    : '';
  start(pickDefault(ch.s));
  syncStar();
}

function start(i) {
  const ch = state.opened;
  if (!ch || !ch.s[i]) return;
  state.current = i;
  state.lastStart = Date.now();
  state.lastProgress = 0;
  const url = ch.s[i].u;
  destroyHls();
  const v = $('#video');
  v.pause();
  v.removeAttribute('src');
  v.load();
  $('#video-msg').style.display = 'none';
  $('#spinner').classList.add('on');
  for (const b of document.querySelectorAll('#servers button[data-i]')) {
    b.classList.toggle('on', +b.dataset.i === i);
  }

  if (v.canPlayType('application/vnd.apple.mpegurl')) {
    v.src = url;
    v.play().catch(() => {
      $('#spinner').classList.remove('on');
    });
    return;
  }
  if (window.Hls && Hls.isSupported()) {
    const cfg = {
      enableWorker: false,
      lowLatencyMode: false,
      liveSyncDurationCount: 2,
      liveMaxLatencyDurationCount: 4,
      maxLiveSyncPlaybackRate: 1.3,
      maxBufferLength: 20,
      maxMaxBufferLength: 40,
      backBufferLength: 30,
      manifestLoadingMaxRetry: 4,
      levelLoadingMaxRetry: 4,
      fragLoadingMaxRetry: 6,
      manifestLoadingRetryDelay: 800,
      levelLoadingRetryDelay: 800,
      fragLoadingRetryDelay: 800,
      startFragPrefetch: true
    };
    if (CacheBustingLoader) cfg.loader = CacheBustingLoader;
    const hls = new Hls(cfg);
    state.hls = hls;
    hls.on(Hls.Events.MANIFEST_PARSED, () => {
      v.play().catch(() => {
        $('#spinner').classList.remove('on');
      });
    });
    hls.on(Hls.Events.ERROR, (_, d) => {
      if (!d.fatal) return;
      if (d.type === Hls.ErrorTypes.MEDIA_ERROR && !state.recovered) {
        state.recovered = true;
        hls.recoverMediaError();
        return;
      }
      fallback();
    });
    hls.loadSource(url);
    hls.attachMedia(v);
    return;
  }
  $('#spinner').classList.remove('on');
  showError(url);
}

function checkStall() {
  if (!state.opened || !state.lastStart) return;
  const v = $('#video');
  if (v.paused || v.ended || v.seeking) return;
  if ($('#video-msg').style.display === 'block') return;
  const ref = state.lastProgress || state.lastStart;
  if (Date.now() - ref > 15000) onStall();
}

function onStall() {
  if (!state.opened) return;
  const now = Date.now();
  if (now - state.lastStart > 30000) state.stalls = 0;
  state.stalls++;
  state.lastProgress = Date.now();
  if (state.stalls >= 2) {
    state.stalls = 0;
    toast('Sinal instável, trocando de servidor…');
    fallback();
  } else {
    toast('Sem sinal, recarregando…');
    start(state.current);
  }
}

function fallback() {
  const ch = state.opened;
  if (!ch) return;
  state.tried.add(state.current);
  const next = ch.s.findIndex((_, i) => i !== state.current && !state.tried.has(i));
  if (next >= 0) {
    toast('Servidor instável, tentando outra qualidade…');
    state.recovered = false;
    start(next);
  } else {
    showError(ch.s[state.current] && ch.s[state.current].u);
  }
}

function showError(url) {
  destroyHls();
  $('#spinner').classList.remove('on');
  $('#video-msg').style.display = 'block';
  $('#video-msg').innerHTML = 'Não foi possível reproduzir este canal. ' +
    `<button id="retry">Tentar de novo</button>` +
    (url ? ` <a href="${esc(url)}" target="_blank" rel="noopener">Abrir direto</a>` : '');
  const retry = $('#retry');
  if (retry) retry.addEventListener('click', () => {
    state.tried = new Set();
    state.recovered = false;
    state.stalls = 0;
    $('#video-msg').style.display = 'none';
    start(state.current);
  });
}

function destroyHls() {
  const h = state.hls;
  if (!h) return;
  state.hls = null;
  try {
    h.stopLoad();
    h.detachMedia();
    h.destroy();
  } catch (e) {}
}

function closePlayer() {
  state.stalls = 0;
  state.lastProgress = 0;
  destroyHls();
  const v = $('#video');
  v.pause();
  v.removeAttribute('src');
  v.load();
  $('#player').classList.add('hidden');
  $('#player-title').textContent = '—';
  $('#servers').innerHTML = '';
  $('#video-msg').style.display = 'none';
  $('#spinner').classList.remove('on');
  $('.player-box').classList.remove('fs');
  if (document.fullscreenElement || document.webkitFullscreenElement) {
    if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
    else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
  }
  state.opened = null;
  state.current = -1;
  state.tried = new Set();
}

function toggleFav() {
  const ch = state.opened;
  if (!ch) return;
  const i = state.favs.indexOf(ch.id);
  if (i >= 0) state.favs.splice(i, 1);
  else state.favs.push(ch.id);
  saveFavs();
  syncStar();
  if (state.tab === 'fav') render();
  else {
    const card = document.querySelector(`.card[data-id="${CSS.escape(ch.id)}"]`);
    if (card) card.outerHTML = cardHTML(ch);
  }
  toast(i >= 0 ? 'Removido dos favoritos' : 'Salvo nos favoritos');
}

function syncStar() {
  const on = state.opened && isFav(state.opened.id);
  $('#fav').classList.toggle('on', !!on);
}

function toggleFullscreen() {
  const v = $('#video');
  const box = $('.player-box');
  if (document.fullscreenElement || document.webkitFullscreenElement) {
    if (document.exitFullscreen) document.exitFullscreen().catch(() => {});
    else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    return;
  }
  if (v.requestFullscreen) {
    v.requestFullscreen().catch(() => {
      if (v.webkitEnterFullscreen) v.webkitEnterFullscreen();
      else box.classList.toggle('fs');
    });
    return;
  }
  if (v.webkitEnterFullscreen) {
    v.webkitEnterFullscreen();
    return;
  }
  box.classList.toggle('fs');
}

function syncFullIcon() {
  const fs = !!(document.fullscreenElement || document.webkitFullscreenElement);
  $('#full').textContent = fs ? '⤢' : '⛶';
  if (!fs && !$('#video').webkitDisplayingFullscreen) $('.player-box').classList.remove('fs');
}

let toastT = 0;
function toast(t) {
  let el = document.querySelector('.toast');
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    document.body.appendChild(el);
  }
  el.textContent = t;
  el.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => el.classList.remove('on'), 1600);
}

init();
