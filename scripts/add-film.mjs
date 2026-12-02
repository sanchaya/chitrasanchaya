// Handles an "Add a film" issue. The issue body is untrusted and is read from the ISSUE_BODY env var only.
// A film is added straight away only if it is on an official channel already in channels.json, or is a free
// Archive.org item. A suggested new channel is left open for a maintainer to confirm it belongs to the rights holder.
// Writes the reply to reply.md; exits 0 when the issue can be closed, 1 when it stays open.
import { readFile, writeFile } from 'node:fs/promises';
import { videos, toFilm, archiveFilm, merge } from './refresh.mjs';

// Issue forms render as "### Label\n\nvalue" blocks.
export function parseIssue(body) {
  const f = {};
  for (const [, label, value] of body.replace(/\r/g, '').matchAll(/^### (.+)\n+([\s\S]*?)(?=\n### |$)/gm)) f[label.trim()] = value.trim() === '_No response_' ? '' : value.trim();
  return { kind: f['What are you adding?'] || '', link: f['Link'] || '', name: f['Film or channel name'] || '' };
}

// Returns { error } or what the link points to. Nothing here is ever rendered as HTML.
export function validate(f) {
  const name = f.name.replace(/[<>"`\\\u0000-\u001f]/g, '').trim().slice(0, 100);
  let url;
  try { url = new URL(f.link.trim()); } catch { return { error: 'The link is not a valid URL.' }; }
  if (url.protocol !== 'https:' || url.username || url.password || url.href.length > 300) return { error: 'The link must be a plain HTTPS link.' };
  const host = url.hostname.replace(/^(www|m)\./, '');
  if (f.kind.startsWith('Official')) {
    const m = host === 'youtube.com' && /^\/(@[\w.-]{3,30}|channel\/UC[\w-]{22})\/?$/.exec(url.pathname);
    return m ? { channel: m[1].replace('channel/', ''), name } : { error: 'A channel link looks like https://www.youtube.com/@handle or https://www.youtube.com/channel/UC…' };
  }
  const v = host === 'youtube.com' && url.pathname === '/watch' ? url.searchParams.get('v')
    : host === 'youtu.be' ? url.pathname.slice(1) : null;
  if (/^[\w-]{11}$/.test(v || '')) return { yt: v, name };
  const ia = host === 'archive.org' && /^\/details\/([\w.-]{1,100})\/?$/.exec(url.pathname)?.[1];
  if (ia) return { ia, name };
  return { error: 'Use a YouTube video link (youtube.com/watch?v=… or youtu.be/…) or an Archive.org page (archive.org/details/…).' };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const reply = async (text, close) => { await writeFile('reply.md', text + '\n'); process.exit(close ? 0 : 1); };
  const e = validate(parseIssue(process.env.ISSUE_BODY || ''));
  if (e.error) await reply(`❌ ${e.error}\n\nEdit the issue to fix it and the check runs again.`, false);
  if (e.channel) await reply('🙏 Thank you. A maintainer will check that this channel belongs to the film\'s rights holder before its films are listed. Only official uploads go on the site.', false);

  const films = JSON.parse(await readFile('films.json', 'utf8'));
  const id = e.yt ? 'yt:' + e.yt : 'ia:' + e.ia;
  if (films.some(f => f.id === id)) await reply('ℹ️ That film is already listed. Thank you!', true);

  let film;
  if (e.yt) {
    const official = new Set(JSON.parse(await readFile('channels.json', 'utf8')).map(c => c.yt).filter(Boolean));
    const v = (await videos([e.yt]).catch(() => []))[0];
    if (!v) await reply('❌ Could not find that YouTube video. It may be private or removed.', false);
    if (!official.has(v.snippet.channelId)) await reply('❌ That video is not on one of the official channels we list, so we cannot be sure it is a legal upload. If the channel belongs to the film\'s producer or rights holder, open a new issue and choose "Official YouTube channel".', false);
    film = toFilm(v);
    if (!film) await reply('❌ That video is not a full film we can show: it must be public, allow embedding, play in India and run at least 70 minutes.', false);
  } else {
    const m = await fetch(`https://archive.org/metadata/${encodeURIComponent(e.ia)}`).then(r => r.json()).catch(() => ({}));
    if (m.metadata?.mediatype !== 'movies') await reply('❌ Could not find a film at that Archive.org link.', false);
    film = archiveFilm({ ...m.metadata, year: m.metadata.year || m.metadata.date?.slice(0, 4) });
    if (!film) await reply('❌ We can only list Archive.org films that carry a Creative Commons or public-domain licence, or that were released more than 60 years ago (public domain in India).', false);
    film.pinned = true;
  }
  if (e.name) film.title = e.name;
  await writeFile('films.json', JSON.stringify(merge(films, [film, ...films]), null, 1) + '\n');
  await reply('✅ Added. It shows on chitra.sanchaya.net within a few minutes. Thank you!', true);
}
