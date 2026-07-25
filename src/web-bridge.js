/**
 * Web bridge — browser stand-in for the Electron preload API.
 *
 * The Cupid Player was written against `window.cupid` (exposed by
 * electron/preload.cjs). When the app is deployed as a plain website
 * (Vercel / Netlify) there is no Electron main process, so this module
 * installs a compatible implementation of the same API surface.
 *
 * Nothing in the player's own code changes: it keeps calling the exact
 * same functions, and gets equivalent behaviour in the browser.
 *
 *   getLocalPlaylist / getLocalAudioPath  → served from the site's static
 *                                           /audio public dir (playlist.json)
 *   getStreamUrlById                      → "youtube:<id>" URLs, played by the
 *                                           hidden YouTube IFrame player
 *                                           (see streamAudio.js)
 *   getStreamUrl(title, artist)           → YouTube Data API search
 *                                           (VITE_YOUTUBE_API_KEY), cached
 *   youtubeFetchPlaylist(url)             → YouTube Data API playlistItems
 *   getAppleMusicToken                    → VITE_APPLE_DEVELOPER_TOKEN
 *   window controls / resize / theme      → no-ops (there is no window chrome
 *                                           to drive in a browser tab)
 *
 * In Electron this module does nothing — the real bridge already exists.
 */

const YT_API = 'https://www.googleapis.com/youtube/v3';
const YT_KEY = import.meta.env.VITE_YOUTUBE_API_KEY;

// Static files from the `audio/` publicDir are served from the site root.
// The player page lives at /player/, so the public root is one level up.
const PUBLIC_ROOT = new URL('..', window.location.href);

// ── YouTube search cache (title|artist → videoId) ───────────
// Data API searches cost 100 quota units each; cache them hard.
const CACHE_KEY = 'cupid-web-yt-search-cache';

function readCache() {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY)) || {};
  } catch {
    return {};
  }
}

function writeCache(cache) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // storage full/blocked — cache is best-effort
  }
}

async function ytFetch(path, params) {
  if (!YT_KEY) {
    throw new Error(
      'YouTube playback is not configured for the web build — set VITE_YOUTUBE_API_KEY (see WEB_DEPLOYMENT.md)'
    );
  }
  const url = new URL(`${YT_API}${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  url.searchParams.set('key', YT_KEY);

  const res = await fetch(url);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`YouTube API ${res.status}: ${text}`);
  }
  return res.json();
}

async function searchVideoId(title, artist) {
  const q = `${title} ${artist}`.trim();
  const cache = readCache();
  if (cache[q]) return cache[q];

  const data = await ytFetch('/search', {
    part: 'snippet',
    type: 'video',
    maxResults: '1',
    q,
  });
  const id = data.items?.[0]?.id?.videoId;
  if (!id) throw new Error(`No playable stream found for "${q}"`);

  cache[q] = id;
  writeCache(cache);
  return id;
}

/** Parse a YouTube playlist URL / bare ID (mirrors src/youtube/api.js). */
function parsePlaylistId(input) {
  if (!input) return null;
  const trimmed = String(input).trim();
  if (/^[A-Za-z0-9_-]{13,}$/.test(trimmed) && /^(PL|LL|FL|RD|UU|UL|OL)/.test(trimmed)) {
    return trimmed;
  }
  try {
    const url = new URL(trimmed);
    const host = url.hostname.replace(/^www\./, '');
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com' || host === 'youtu.be') {
      const list = url.searchParams.get('list');
      if (list) return list;
    }
  } catch {
    // not a URL
  }
  return null;
}

async function fetchPlaylistEntries(playlistUrl) {
  const playlistId = parsePlaylistId(playlistUrl);
  if (!playlistId) throw new Error('Not a recognised YouTube playlist URL');

  const entries = [];
  let pageToken;
  do {
    const data = await ytFetch('/playlistItems', {
      part: 'snippet',
      maxResults: '50',
      playlistId,
      ...(pageToken ? { pageToken } : {}),
    });
    for (const item of data.items || []) {
      const sn = item.snippet;
      const videoId = sn?.resourceId?.videoId;
      // Skip deleted/private entries
      if (!videoId || sn.title === 'Private video' || sn.title === 'Deleted video') continue;
      entries.push({
        title: sn.title,
        artist: (sn.videoOwnerChannelTitle || '').replace(/ - Topic$/, ''),
        videoId,
      });
    }
    pageToken = data.nextPageToken;
  } while (pageToken);

  return entries;
}

// ── Install the bridge (browser only) ───────────────────────
if (!window.cupid) {
  window.cupid = {
    // Marker so streamAudio.js knows to use the YouTube-backed audio element
    isWeb: true,
    version: null,

    // ── Window chrome — no window to drive in a browser tab ──
    openPlayer: () => {},
    minimize: () => {},
    maximize: () => {},
    close: () => {},
    resize: () => {},
    setTheme: () => {},
    openExternal: (url) => window.open(url, '_blank', 'noopener'),

    // ── Local playlist (static files from the audio/ publicDir) ──
    getLocalPlaylist: async () => {
      try {
        const res = await fetch(new URL('playlist.json', PUBLIC_ROOT), { cache: 'no-cache' });
        if (!res.ok) return [];
        const parsed = await res.json();
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    },
    getLocalAudioPath: (filename) =>
      new URL(String(filename).split('/').map(encodeURIComponent).join('/'), PUBLIC_ROOT).href,
    openMusicFolder: async () => {},

    // ── Streaming (YouTube IFrame player, see streamAudio.js) ──
    getStreamUrlById: async (videoId) => `youtube:${videoId}`,
    getStreamUrl: async (title, artist) => `youtube:${await searchVideoId(title, artist)}`,

    // ── Apple Music developer token (pre-signed, from env) ──
    getAppleMusicToken: async () => import.meta.env.VITE_APPLE_DEVELOPER_TOKEN || null,

    // ── YouTube playlists via Data API key ──
    youtubeFetchPlaylist: (url) => fetchPlaylistEntries(url),
    // youtubeOauthStart intentionally NOT provided on the web:
    // youtube/auth.js detects this and the UI falls back to the
    // existing "paste a playlist link" flow, which works via API key.
    youtubeOauthCancel: () => {},
  };

  // Aspect-locked, centered presentation for the web (see index.css).
  document.documentElement.classList.add('web-player');
  document.body.classList.add('web-player');
}
