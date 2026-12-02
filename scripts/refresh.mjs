// Nightly: rebuilds films.json from the official YouTube channels in channels.json (needs the YT_API_KEY secret)
// and from public-domain or openly licensed Kannada films on Archive.org. It also drops films that were removed,
// made private or blocked from embedding. When a source cannot be reached, its films from yesterday are kept.
import { readFile, writeFile } from 'node:fs/promises';
import { minutes, isFullMovie, cleanTitle, isFreeArchiveItem, pdCutoff } from '../films.js';

const KEY = process.env.YT_API_KEY;
const readJSON = f => readFile(f, 'utf8').then(JSON.parse);
const today = () => new Date().toISOString().slice(0, 10);

async function yt(path, params) {
  const r = await fetch(`https://www.googleapis.com/youtube/v3/${path}?${new URLSearchParams({ ...params, key: KEY })}`);
  if (!r.ok) throw new Error(`YouTube API ${path} ${r.status}`);
  return r.json();
}

export async function resolveChannel(c) {
  if (c.yt) return c.yt;
  const d = await yt('channels', { part: 'id,snippet', forHandle: c.handle });
  const ch = d.items?.[0];
  if (ch) console.log(`resolved ${c.handle} -> ${ch.id} "${ch.snippet.title}"`);
  return ch?.id;
}

// Full details for up to any number of video ids, 50 per call (1 quota unit each).
export async function videos(ids) {
  const out = [];
  for (let i = 0; i < ids.length; i += 50) out.push(...(await yt('videos', { part: 'snippet,contentDetails,status', id: ids.slice(i, i + 50).join(',') })).items);
  return out;
}

// A video we list: public, embeddable, not blocked in India, long enough and not a song or scene compilation.
export function toFilm(v) {
  const r = v.contentDetails.regionRestriction;
  const blockedIN = r && (r.blocked?.includes('IN') || (r.allowed && !r.allowed.includes('IN')));
  const mins = minutes(v.contentDetails.duration);
  if (v.status.privacyStatus !== 'public' || !v.status.embeddable || blockedIN || !isFullMovie(v.snippet.title, mins)) return null;
  return { id: 'yt:' + v.id, title: cleanTitle(v.snippet.title), full: v.snippet.title, channel: v.snippet.channelTitle, ch: v.snippet.channelId, mins, thumb: `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg` };
}

async function uploads(channelId) {
  const ids = [];
  let pageToken;
  do {
    const d = await yt('playlistItems', { part: 'contentDetails', playlistId: 'UU' + channelId.slice(2), maxResults: 50, ...(pageToken && { pageToken }) });
    ids.push(...d.items.map(i => i.contentDetails.videoId));
    pageToken = d.nextPageToken;
  } while (pageToken);
  return ids;
}

async function youtubeFilms(channels, old) {
  const known = old.filter(f => f.id.startsWith('yt:'));
  if (!KEY) { console.log('no YT_API_KEY: keeping YouTube films as they are'); return known; }
  const ids = new Set(known.map(f => f.id.slice(3)));
  const official = new Set();
  const failed = new Set();
  for (const c of channels) {
    try {
      c.yt = await resolveChannel(c);
      if (!c.yt) { console.log(`not found: ${c.handle}`); continue; }
      official.add(c.yt);
      const up = await uploads(c.yt);
      up.forEach(id => ids.add(id));
      console.log(`${c.name}: ${up.length} uploads`);
    } catch (e) { console.log(`fail ${c.name}: ${e.message}`); if (c.yt) failed.add(c.yt); }
  }
  const films = (await videos([...ids])).map(toFilm).filter(f => f && official.has(f.ch));
  // keep a failed channel's films from yesterday rather than dropping them for one bad night
  return [...films, ...known.filter(f => failed.has(f.ch) && !films.some(n => n.id === f.id))];
}

export const IA_QUERY = `mediatype:movies AND (language:kan OR language:kannada OR subject:kannada) AND year:[1900 TO ${pdCutoff()}]`;
export function archiveFilm(d) {
  if (!d.identifier || !isFreeArchiveItem(d)) return null;
  const title = String([d.title].flat()[0] || d.identifier);
  return { id: 'ia:' + d.identifier, title: cleanTitle(title), full: title, channel: 'Archive.org', year: parseInt(d.year, 10) || undefined, licence: 'public domain in India (60+ years old)', thumb: `https://archive.org/services/img/${encodeURIComponent(d.identifier)}` };
}

async function archiveFilms(old) {
  const known = old.filter(f => f.id.startsWith('ia:'));
  try {
    const q = new URLSearchParams({ q: IA_QUERY, rows: 2000, output: 'json' });
    ['identifier', 'title', 'year'].forEach(f => q.append('fl[]', f));
    const r = await fetch(`https://archive.org/advancedsearch.php?${q}`);
    if (!r.ok) throw new Error(r.status);
    const found = (await r.json()).response.docs.map(archiveFilm).filter(Boolean);
    // films people submitted may lack the Kannada tag, so check those one by one
    const pinned = [];
    for (const f of known.filter(f => f.pinned && !found.some(n => n.id === f.id))) {
      const m = await fetch(`https://archive.org/metadata/${encodeURIComponent(f.id.slice(3))}`).then(r => r.json()).catch(() => null);
      if (m === null || m.metadata) pinned.push(f); // keep on network errors; drop only items that are gone
    }
    console.log(`Archive.org: ${found.length} free films, ${pinned.length} submitted`);
    return [...found, ...pinned];
  } catch (e) { console.log(`Archive.org failed: ${e.message}`); return known; }
}

// Keeps the date each film was first added, so "new" stays meaningful, and the pinned flag from submissions.
export function merge(old, fresh) {
  const before = new Map(old.map(f => [f.id, f]));
  return fresh.map(f => ({ ...f, added: before.get(f.id)?.added || today(), ...(before.get(f.id)?.pinned && { pinned: true }) }))
    .sort((a, b) => b.added.localeCompare(a.added) || a.title.localeCompare(b.title));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const old = await readJSON('films.json');
  const channels = await readJSON('channels.json');
  const films = merge(old, [...await youtubeFilms(channels, old), ...await archiveFilms(old)]);
  await writeFile('films.json', JSON.stringify(films, null, 1) + '\n');
  await writeFile('channels.json', JSON.stringify(channels, null, 1) + '\n');
  console.log(`${films.length} films (was ${old.length})`);
}
