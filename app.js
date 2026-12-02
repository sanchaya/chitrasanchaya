import { matches } from './films.js';

const $ = id => document.getElementById(id);
const PAGE = 60;

let tab = 'all', all = [], shown = [], limit = PAGE, current = null;

function readFavs() {
  try { return JSON.parse(localStorage.getItem('film-favs')) || []; } catch { return []; }
}
function writeFavs(f) {
  try { localStorage.setItem('film-favs', JSON.stringify(f)); } catch { /* private mode: favourites just won't persist */ }
}
const isFav = f => readFavs().some(x => x.id === f.id);

function render(reset = true) {
  if (reset) limit = PAGE;
  const q = $('filter').value.trim(), src = $('source').value;
  const pool = tab === 'favs' ? readFavs() : tab === 'classic' ? all.filter(f => f.id.startsWith('ia:')) : all;
  shown = pool.filter(f => (!src || f.channel === src) && matches(f, q));
  $('status').textContent = tab === 'favs' && !pool.length
    ? 'No favourites yet. Tap ♥ on any film to save it here.'
    : `${shown.length} ಚಿತ್ರಗಳು · ${shown.length} films`;
  $('list').replaceChildren(...shown.slice(0, limit).map(card));
  $('more').hidden = shown.length <= limit;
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
$('more').onclick = () => { limit += PAGE; render(false); };

fetch('films.json').then(r => (r.ok ? r.json() : Promise.reject())).then(fs => {
  all = fs;
  const sources = [...new Set(fs.map(f => f.channel))].sort();
  $('source').replaceChildren(new Option('ಎಲ್ಲಾ ಮೂಲಗಳು · All sources', ''), ...sources.map(s => new Option(s, s)));
  render();
}).catch(() => { $('status').textContent = 'Could not load the film list. Check your connection and try again.'; });

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
