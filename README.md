# ಚಿತ್ರ ಸಂಚಯ · Chitra Sanchaya

[![Chitra Sanchaya](img/og.png)](https://cinema.sanchaya.net)

A static catalogue of Kannada films you can watch free and legally. Live at https://cinema.sanchaya.net (GitHub Pages; no backend). Sister site of [ಟಿವಿ ಸಂಚಯ](https://tv.sanchaya.net) and [ರೇಡಿಯೋ ಸಂಚಯ](https://radio.sanchaya.net).

**What is listed, and why it is legal**
- Full films uploaded by their producers or rights holders on their **official YouTube channels**, listed in `channels.json`, played through YouTube's own embed. No other YouTube channel is used.
- Kannada films on **Archive.org** released more than 60 years ago. Uploaders' own Creative Commons or public-domain labels are not trusted, because many pirated recent films carry them. Indian copyright in a film lasts 60 years from the year after release (Copyright Act s.26), so in 2026 that means 1965 or earlier. The year comes from the uploader, so report any wrong entry.
- No pirated uploads. A video only counts as a film if it runs at least 70 minutes, is public, allows embedding, plays in India, and is not a song jukebox or scene compilation (`films.js`).

**How the list is built:** `.github/workflows/refresh.yml` runs `scripts/refresh.mjs` every night at 02:00 IST. It reads every upload of each official channel through the YouTube Data API (repo secret `YT_API_KEY`), searches Archive.org, and rewrites `films.json`. Films that were removed, made private or blocked from embedding drop out the same night. If a source is unreachable, yesterday's films from it are kept.

**Add a film:** the site links to an issue form. `.github/workflows/add-film.yml` validates it (HTTPS YouTube or Archive.org links only; text is sanitised), adds a film only if it is on an official channel already in `channels.json` or is a free Archive.org item, replies and closes the issue. A suggested new channel stays open until a maintainer confirms it belongs to the rights holder and adds it to `channels.json` (`name`, `yt` channel id or `handle`, `owner`).

Run locally: `python3 -m http.server` and open http://localhost:8000. Test: `node test/films.test.mjs`.

© [ಸಂಚಯ](https://sanchaya.org) ಮತ್ತು [ಸಂಚಿ ಫೌಂಡೇಶನ್](https://sanchifoundation.org)
