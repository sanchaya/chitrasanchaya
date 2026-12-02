// Rules shared by the page and the nightly/submission scripts.

// A full film runs at least this long; shorter uploads are songs, scenes or trailers.
export const MIN_MINUTES = 70;
const NOT_A_FILM = /jukebox|video songs?|all songs|songs collection|comedy scenes?|super scenes?|best scenes?|trailer|teaser|making|interview|press meet|#shorts|\blive\b/i;

// ISO 8601 duration from the YouTube API ("PT2H14M3S") to whole minutes.
export function minutes(iso) {
  const [, h = 0, m = 0] = /^PT(?:(\d+)H)?(?:(\d+)M)?/.exec(iso || '') || [];
  return +h * 60 + +m;
}

export const isFullMovie = (title, mins) => mins >= MIN_MINUTES && !NOT_A_FILM.test(title);

// "Raja Huli Kannada Full Movie | Yash | Meghana Raj" -> "Raja Huli"
export function cleanTitle(t) {
  const first = t.split(/\s[|｜•]\s|\s-\s/)[0];
  return (first.replace(/\(?\b(19|20)\d\d\)?|\[.*?\]/g, '')
    .replace(/(\b(new|latest|super ?hit|old|full|kannada|hd|movies?|films?|cinema)\b[\s-]*){2,}/gi, ' ') // "Kannada Full HD Movie"
    .replace(/[\s–—:,-]+$|^[\s–—:,-]+/g, '').replace(/\s{2,}/g, ' ').trim()) || t.trim();
}

// India: copyright in a film runs 60 years from the year after release (Copyright Act s.26),
// so a 1965 film entered the public domain on 1 Jan 2026.
export const pdCutoff = (now = new Date()) => now.getUTCFullYear() - 61;

// An Archive.org item is listed only when it carries an open licence, or its release year is past the cutoff.
export function isFreeArchiveItem({ licenseurl, year }, now) {
  if (/creativecommons\.org|publicdomain/i.test(licenseurl || '')) return true;
  const y = parseInt(year, 10);
  return y > 1900 && y <= pdCutoff(now);
}

export function matches(f, q) {
  if (!q) return true;
  const s = `${f.title} ${f.full || ''} ${f.channel || ''} ${f.year || ''}`.toLowerCase();
  return q.toLowerCase().split(/\s+/).every(w => s.includes(w));
}
