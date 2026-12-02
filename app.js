import { matches } from './films.js?v=3';

const $ = id => document.getElementById(id);
// The page never scrolls: the grid shows as many films as fit, and Previous/Next move through pages.
const SHORT = 520; // below this height (phones in landscape, 200% zoom) the page scrolls normally so nothing is cut off

let tab = 'all', all = [], shown = [], current = null, first = 0, size = 12;

function readFavs() {
  try { return JSON.parse(localStorage.getItem('film-favs')) || []; } catch { return []; }
}
function writeFavs(f) {
  try { localStorage.setItem('film-favs', JSON.stringify(f)); } catch { /* private mode: favourites just won't persist */ }
}
const isFav = f => readFavs().some(x => x.id === f.id);

function render(reset = true) {
  if (reset) first = 0;
  const q = $('filter').value.trim(), src = $('source').value;
  const pool = tab === 'favs' ? readFavs() : tab === 'classic' ? all.filter(f => f.id.startsWith('ia:')) : all;
  shown = pool.filter(f => (!src || f.channel === src) && matches(f, q));
  if (tab === 'favs' && !pool.length) $('status').textContent = 'No favourites yet. Tap ♥ on any film to save it here.';
  draw();
}

// How many cards fit in the list's box: columns from its width, rows from one measured card.
function fit() {
  const list = $('list'), gap = 12;
  const cols = Math.max(1, Math.floor((list.clientWidth + gap) / (parseFloat(getComputedStyle(list).getPropertyValue('--card')) + gap)));
  if (innerHeight < SHORT) return cols * 2;
  const h = list.querySelector('.film')?.offsetHeight || 200;
  return cols * Math.max(1, Math.floor((list.clientHeight + gap) / (h + gap)));
}

function draw() {
  first = Math.max(0, Math.min(first, shown.length - 1));
  $('list').replaceChildren(...shown.slice(first, first + size).map(card));
  const n = fit();
  if (n !== size) { size = n; first -= first % size; $('list').replaceChildren(...shown.slice(first, first + size).map(card)); }
  const pages = Math.max(1, Math.ceil(shown.length / size)), page = Math.floor(first / size) + 1;
  $('prev').disabled = page === 1;
  $('next').disabled = page === pages;
  $('pageInfo').textContent = `${page} / ${pages}`;
  if (!(tab === 'favs' && !shown.length && !$('filter').value)) $('status').textContent = `${shown.length} ಚಿತ್ರಗಳು · ${shown.length} films · page ${page} of ${pages}`;
}

function turn(d) {
  const next = first + d * size;
  if (next < 0 || next >= shown.length) return;
  first = next;
  draw();
}

function card(f) {
  const li = document.createElement('li');
  li.className = 'film' + (current?.id === f.id ? ' playing' : '');
  li.dataset.id = f.id;
  li.tabIndex = 0;
  li.setAttribute('role', 'button');
  li.setAttribute('aria-label', `Watch ${f.title}`);
  const img = document.createElement('img');
  img.alt = ''; img.loading = 'lazy';
  if (f.thumb?.startsWith('https://')) img.src = f.thumb;
  img.onerror = () => img.removeAttribute('src');
  const row = document.createElement('div'); row.className = 'row';
  const meta = document.createElement('div'); meta.className = 'meta';
  const b = document.createElement('b'); b.textContent = f.title; b.title = f.full || f.title;
  const sp = document.createElement('span'); sp.textContent = [f.year, f.mins && `${Math.floor(f.mins / 60)}h ${f.mins % 60}m`, f.channel].filter(Boolean).join(' · ');
  meta.append(b, sp);
  const fav = document.createElement('button');
  fav.className = 'fav' + (isFav(f) ? ' on' : '');
  fav.textContent = '♥';
  fav.setAttribute('aria-label', 'Toggle favourite');
  fav.onclick = e => { e.stopPropagation(); toggleFav(f); fav.classList.toggle('on', isFav(f)); };
  row.append(meta, fav);
  li.append(img, row);
  li.onclick = () => play(f);
  li.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); play(f); } };
  return li;
}

function toggleFav(f) {
  const favs = readFavs();
  const i = favs.findIndex(x => x.id === f.id);
  i >= 0 ? favs.splice(i, 1) : favs.push(f);
  writeFavs(favs);
  if (tab === 'favs') render();
}

function play(f) {
  current = f;
  const [src, id] = [f.id.slice(0, 2), encodeURIComponent(f.id.slice(3))];
  $('frame').src = src === 'yt' ? `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0` : `https://archive.org/embed/${id}`;
  $('pName').textContent = f.title;
  $('pInfo').textContent = src === 'yt' ? `${f.channel} · official upload on YouTube` : `Archive.org · ${f.licence || 'public domain'}`;
  $('screen').hidden = false;
  document.querySelectorAll('.film').forEach(el => el.classList.toggle('playing', el.dataset.id === f.id));
  $('screen').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

$('pClose').onclick = () => {
  $('frame').src = 'about:blank';
  $('screen').hidden = true;
  current = null;
  document.querySelectorAll('.film.playing').forEach(el => el.classList.remove('playing'));
};
document.querySelectorAll('nav.tabs button').forEach(btn => btn.onclick = () => {
  document.querySelectorAll('nav.tabs button').forEach(b => b.classList.toggle('active', b === btn));
  tab = btn.dataset.tab;
  render();
});
$('filter').oninput = () => render();
$('source').onchange = () => render();
$('prev').onclick = () => turn(-1);
$('next').onclick = () => turn(1);
document.addEventListener('keydown', e => {
  const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName);
  const d = { PageDown: 1, PageUp: -1, ...(!typing && { ArrowRight: 1, ArrowLeft: -1 }) }[e.key];
  if (!d || e.altKey || e.ctrlKey || e.metaKey) return;
  e.preventDefault();
  turn(d);
});
// Re-fit when the window resizes or the player opens or closes.
new ResizeObserver(() => all.length && draw()).observe($('list'));

fetch('films.json', { cache: 'no-cache' }).then(r => (r.ok ? r.json() : Promise.reject())).then(fs => {
  all = fs;
  const sources = [...new Set(fs.map(f => f.channel))].sort();
  $('source').replaceChildren(new Option('ಎಲ್ಲಾ ಮೂಲಗಳು · All sources', ''), ...sources.map(s => new Option(s, s)));
  render();
}).catch(() => { $('status').textContent = 'Could not load the film list. Check your connection and try again.'; });

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
