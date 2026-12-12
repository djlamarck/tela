const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const state = {
  tab: localStorage.getItem('tab') || 'live',
  cc: localStorage.getItem('cc') || 'BR',
  q: '', idx: null, cache: {}, global: null, extra: [],
  favs: JSON.parse(localStorage.getItem('favs') || '[]'),
  hls: null, current: [], opened: null
};

async function j(u) {
  const r = await fetch(u, { cache: 'no-cache' });
  if (!r.ok) throw new Error(r.status);
  return r.json();
}

init();

async function init() {
  bind();
  try { state.idx = await j('data/index.json'); }
  catch (e) { $('#status').textContent = 'Falha ao carregar os dados. Recarregue.'; return; }
  try { state.extra = await j('data/custom.json'); } catch (e) { state.extra = []; }
  const list = Object.entries(state.idx.countries).sort((a, b) => a[1].n.localeCompare(b[1].n));
  $('#country').innerHTML = list.map(([c, v]) => `<option value="${c}">${v.f || ''} ${esc(v.n)} (${v.count})</option>`).join('');
  if (!state.idx.countries[state.cc]) state.cc = 'BR';
  $('#country').value = state.cc;
  syncTabs();
  render();
}

function bind() {
  $('#q').addEventListener('input', e => { state.q = e.target.value.trim(); render(); });
  $('#country').addEventListener('change', e => { state.cc = e.target.value; localStorage.setItem('cc', state.cc); render(); });
  $$('#tabs button').forEach(b => b.addEventListener('click', () => {
    state.tab = b.dataset.tab; localStorage.setItem('tab', state.tab); syncTabs(); render();
  }));
  $('#close').addEventListener('click', closePlayer);
  $('#player').addEventListener('click', e => { if (e.target.id === 'player') closePlayer(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closePlayer(); });
  $('#video').addEventListener('error', () => {
    if (!state.opened) return;
    msg('Não foi possível reproduzir aqui. <a href="' + esc($('#video').src) + '" target="_blank" rel="noopener">Abrir direto</a>');
  });
  $('#grid').addEventListener('click', e => {
    const card = e.target.closest('.card'); if (!card) return;
    const it = state.current[+card.dataset.i]; if (!it) return;
    if (it.kind === 'm') openMovie(it); else openChannel(it);
  });
}

function syncTabs() {
  $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === state.tab));
  $('#country').style.display = state.tab === 'live' ? '' : 'none';
}

async function render() {
  const st = $('#status'), grid = $('#grid');
  st.textContent = 'Carregando…'; grid.innerHTML = '';
  try {
    let items = [], note = '';
    if (state.tab === 'live') {
      if (state.q.length >= 2) {
        if (!state.global) state.global = await j('data/busca.json');
        const q = norm(state.q);
        const extra = state.extra.filter(x => norm(x.n).includes(q))
          .map(x => ({ kind: 'c', ...x, global: true }));
        items = extra.concat(state.global.filter(x => norm(x[0]).includes(q)).slice(0, 400)
          .map(x => ({ kind: 'c', n: x[0], l: x[1], c: x[2], s: [{ u: x[3], q: '' }], global: true })));
        note = ' (todos os países)';
      } else {
        items = (await live(state.cc)).map(x => ({ kind: 'c', ...x }));
      }
    } else if (state.tab === 'movies' || state.tab === 'toons') {
      const f = state.tab === 'movies' ? 'filmes' : 'desenhos';
      items = (await j('data/' + f + '.json')).map(x => ({ kind: 'm', ...x })).filter(x => !state.q || norm(x.t).includes(norm(state.q)));
    } else {
      items = state.favs.map(f => ({ kind: f.kind, ...f }));
      if (state.q) items = items.filter(x => norm(x.kind === 'm' ? x.t : x.n).includes(norm(state.q)));
    }
    state.current = items;
    grid.className = state.tab === 'live' || state.tab === 'fav' ? '' : 'posters';
    grid.innerHTML = items.map((it, i) => it.kind === 'm' ? movieCard(it, i) : chanCard(it, i)).join('');
    st.textContent = items.length ? `${items.length} ${items.length === 1 ? 'item' : 'itens'}${note}${state.q ? ' para "' + state.q + '"' : ''}` : 'Nada encontrado.';
    if (!items.length && state.tab === 'fav') st.textContent = 'Nenhum favorito ainda. Abra um canal ou filme e toque em ☆.';
  } catch (e) {
    st.textContent = 'Erro ao carregar. Verifique a conexão e tente de novo.';
  }
}

async function live(cc) {
  if (!state.cache[cc]) state.cache[cc] = await j('data/' + cc + '.json');
  const extra = state.extra.filter(x => x.c === cc);
  const base = state.cache[cc].filter(x => !extra.some(e => e.n === x.n && (e.s[0] || {}).u === (x.s[0] || {}).u));
  return extra.concat(base);
}

function catName(id) { return (state.idx.cats && state.idx.cats[id]) || id || ''; }
function flagOf(cc) { return (state.idx.countries[cc] && state.idx.countries[cc].f) || ''; }

function chanCard(c, i) {
  const fav = state.favs.some(f => f.kind === 'c' && f.n === c.n && f.s[0].u === c.s[0].u);
  return `<div class="card${fav ? ' fav' : ''}" data-i="${i}">
    <div class="thumb"><span class="ini">${esc((c.n || '?').charAt(0))}</span>${c.l ? `<img loading="lazy" src="${esc(c.l)}" alt="" onerror="this.remove()">` : ''}</div>
    <div class="nm">${c.global ? flagOf(c.c) + ' ' : ''}${esc(c.n)}</div>
    <div class="sub">${esc(c.cat && c.cat.length ? catName(c.cat[0]) : (c.s[0].q || 'ao vivo'))}</div>
    <div class="live"><i></i>AO VIVO</div>
  </div>`;
}

function movieCard(m, i) {
  const fav = state.favs.some(f => f.kind === 'm' && f.id === m.id);
  return `<div class="card poster${fav ? ' fav' : ''}" data-i="${i}">
    <div class="thumb"><span class="ini">${esc((m.t || '?').charAt(0))}</span><img loading="lazy" src="${esc(m.p)}" alt="" onerror="this.remove()"></div>
    <div class="nm">${esc(m.t)}</div>
    <div class="sub">${esc(m.y || '')}</div>
  </div>`;
}

function msg(html) {
  const m = $('#video-msg');
  if (!html) { m.style.display = 'none'; m.innerHTML = ''; return; }
  m.innerHTML = html; m.style.display = 'block';
}

function destroyHls() { if (state.hls) { try { state.hls.destroy(); } catch (e) {} state.hls = null; } }

function play(url) {
  const v = $('#video');
  msg(''); destroyHls(); v.pause(); v.removeAttribute('src'); v.load();
  if (!url) { msg('Sem servidor disponível.'); return; }
  if (/\.m3u8(\?|$)/i.test(url) && !v.canPlayType('application/vnd.apple.mpegurl')) {
    if (window.Hls && Hls.isSupported()) {
      const h = new Hls({ maxBufferLength: 24, manifestLoadingMaxRetry: 2, levelLoadingMaxRetry: 2 });
      h.on(Hls.Events.ERROR, (ev, d) => {
        if (!d.fatal) return;
        const a = '<a href="' + esc(url) + '" target="_blank" rel="noopener">Abrir direto</a>';
        msg(d.type === Hls.ErrorTypes.NETWORK_ERROR ? 'O canal pode não permitir este navegador.' + a : 'Erro de reprodução. ' + a);
      });
      h.loadSource(url); h.attachMedia(v); state.hls = h;
    } else {
      msg('Formato não suportado aqui. <a href="' + esc(url) + '" target="_blank" rel="noopener">Abrir direto</a>');
    }
  } else {
    v.src = url;
  }
  v.play().catch(() => {});
}

function openChannel(c) {
  state.opened = { kind: 'c', item: c };
  $('#player-title').textContent = c.n;
  const srv = c.s || [];
  $('#servers').innerHTML = srv.length > 1 ? srv.map((s, i) => `<button data-i="${i}" class="${i ? '' : 'on'}">${esc(s.q || 'Servidor ' + (i + 1))}</button>`).join('') : '';
  $('#servers').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    [...$('#servers').children].forEach(x => x.classList.remove('on')); b.classList.add('on');
    play(srv[+b.dataset.i].u);
  };
  $('#player').classList.remove('hidden');
  updateStar();
  play(srv[0] && srv[0].u);
}

function openMovie(m) {
  state.opened = { kind: 'm', item: m };
  $('#player-title').textContent = m.t + (m.y ? ' (' + m.y + ')' : '');
  $('#servers').innerHTML = ''; $('#servers').onclick = null;
  $('#player').classList.remove('hidden');
  updateStar();
  play(m.u);
}

function closePlayer() {
  $('#video').pause(); destroyHls(); $('#video').removeAttribute('src'); $('#video').load();
  $('#player').classList.add('hidden'); state.opened = null; msg('');
}

function favKey(op) { return op.kind === 'm' ? 'm|' + op.item.id : 'c|' + op.item.n + '|' + op.item.s[0].u; }
function isFav(op) { return state.favs.some(f => f.k === favKey(op)); }
function updateStar() {
  const op = state.opened; if (!op) return;
  let b = document.querySelector('.player-head .star');
  if (!b) {
    b = document.createElement('button'); b.className = 'star'; b.setAttribute('aria-label', 'Favoritar');
    b.onclick = () => toggleFav();
    $('.player-head').insertBefore(b, $('#close'));
  }
  b.textContent = isFav(op) ? '★' : '☆';
}
function toggleFav() {
  const op = state.opened; if (!op) return;
  const k = favKey(op);
  const at = state.favs.findIndex(f => f.k === k);
  if (at >= 0) state.favs.splice(at, 1);
  else state.favs.push({ k, kind: op.kind, ...op.item });
  localStorage.setItem('favs', JSON.stringify(state.favs));
  updateStar();
  if (state.tab === 'fav' || state.tab === 'live') render();
  toast(at >= 0 ? 'Removido dos favoritos' : 'Salvo nos favoritos');
}
let toastT = 0;
function toast(t) {
  let el = document.querySelector('.toast');
  if (!el) { el = document.createElement('div'); el.className = 'toast'; document.body.appendChild(el); }
  el.textContent = t; el.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 1600);
}
