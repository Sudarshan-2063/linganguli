/**
 * Spotify Web Playback SDK — real Spotify audio, in the browser.
 *
 * This module is a thin controller around Spotify's SDK. It is deliberately
 * defensive: the SDK only works under a fairly narrow set of conditions, and
 * whenever any of them isn't met the caller is expected to fall back to the
 * existing YouTube audio path (see useSpotifyPlayer.js).
 *
 * Requirements the SDK imposes — none of which we can work around:
 *   • Spotify Premium on the logged-in account (free accounts are refused)
 *   • A desktop browser. Spotify does NOT support the SDK on mobile browsers
 *     (iOS Safari, Android Chrome, etc.) — it simply never becomes ready.
 *   • A secure context (https, or localhost during development)
 *   • Encrypted Media Extensions / Widevine (missing in plain Electron builds)
 *
 * Because one Spotify account can only play in one place at a time, starting
 * playback here will take over from the Spotify app if it's already playing.
 */

const SDK_SRC = 'https://sdk.scdn.co/spotify-player.js';
const API_BASE = 'https://api.spotify.com/v1';
const PLAYER_NAME = 'Cupid Player ♥';
const READY_TIMEOUT_MS = 10000;

/**
 * Fast, synchronous "is this even worth trying?" check.
 * Keeps phones from sitting through a pointless 10s timeout before the
 * YouTube fallback kicks in.
 */
export function isWebPlaybackSupported() {
  if (typeof window === 'undefined') return false;

  // Secure context — the SDK refuses to run over plain http (localhost is fine)
  if (!window.isSecureContext) return false;

  const ua = navigator.userAgent || '';
  const isMobileUA = /Android|iPhone|iPad|iPod|Opera Mini|IEMobile|Mobile|Silk/i.test(ua);
  // iPadOS 13+ reports itself as a Mac; the touch-point count gives it away
  const isIPadOS = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  if (isMobileUA || isIPadOS) return false;

  // The SDK needs EME for its DRM-protected stream
  if (typeof navigator.requestMediaKeySystemAccess !== 'function') return false;

  return true;
}

// ── SDK script loading (once per page) ──────────────────────
let sdkPromise = null;

function loadSdk() {
  if (sdkPromise) return sdkPromise;

  sdkPromise = new Promise((resolve, reject) => {
    if (window.Spotify?.Player) {
      resolve(window.Spotify);
      return;
    }

    const timer = setTimeout(
      () => reject(new Error('Spotify SDK script timed out')),
      READY_TIMEOUT_MS
    );

    // The SDK calls this global when it has finished booting
    const previous = window.onSpotifyWebPlaybackSDKReady;
    window.onSpotifyWebPlaybackSDKReady = () => {
      if (typeof previous === 'function') previous();
      clearTimeout(timer);
      resolve(window.Spotify);
    };

    const existing = document.querySelector(`script[src="${SDK_SRC}"]`);
    if (!existing) {
      const script = document.createElement('script');
      script.src = SDK_SRC;
      script.async = true;
      script.onerror = () => {
        clearTimeout(timer);
        reject(new Error('Spotify SDK script failed to load'));
      };
      document.head.appendChild(script);
    }
  }).catch((err) => {
    sdkPromise = null; // allow a later retry
    throw err;
  });

  return sdkPromise;
}

/**
 * Boot a Web Playback SDK player and resolve with a controller.
 *
 * Rejects if the SDK can't be used — the caller should then fall back.
 *
 * @param {object}   opts
 * @param {Function} opts.getToken   async () => access token
 * @param {Function} opts.onEnded    called when the current track finishes
 * @param {Function} opts.onError    called with non-fatal playback errors
 * @param {number}   opts.volume     0..1 initial volume
 */
export async function createSpotifyWebPlayer({ getToken, onEnded, onError, volume = 1 }) {
  const Spotify = await loadSdk();

  const player = new Spotify.Player({
    name: PLAYER_NAME,
    volume,
    getOAuthToken: (cb) => {
      Promise.resolve(getToken())
        .then((t) => cb(t))
        .catch(() => cb(null));
    },
  });

  let deviceId = null;
  let destroyed = false;

  // ── Track-ended detection ─────────────────────────────────
  // We queue one URI at a time, so when a track finishes Spotify reports
  // paused-at-zero. Comparing against the previous state tells a natural
  // ending apart from the user hitting pause or seeking back to the start.
  let prevPosition = 0;
  let prevPaused = true;
  let prevTrackId = null;
  let suppressEnded = false;

  player.addListener('player_state_changed', (state) => {
    if (!state || destroyed) return;

    const trackId = state.track_window?.current_track?.id ?? null;
    const endedNow =
      state.paused &&
      state.position === 0 &&
      !prevPaused &&
      prevPosition > 0 &&
      prevTrackId === trackId;

    prevPosition = state.position;
    prevPaused = state.paused;
    prevTrackId = trackId;

    if (endedNow && !suppressEnded) {
      onEnded?.();
    }
  });

  const fatal = [];
  player.addListener('initialization_error', ({ message }) =>
    fatal.push(`initialization_error: ${message}`)
  );
  player.addListener('authentication_error', ({ message }) =>
    fatal.push(`authentication_error: ${message}`)
  );
  // Raised for non-Premium accounts
  player.addListener('account_error', ({ message }) =>
    fatal.push(`account_error: ${message}`)
  );
  player.addListener('playback_error', ({ message }) => onError?.(new Error(message)));

  // ── Wait for a device id (or give up and let the caller fall back) ──
  const ready = new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(fatal[0] || 'Spotify player never became ready'));
    }, READY_TIMEOUT_MS);

    player.addListener('ready', ({ device_id }) => {
      clearTimeout(timer);
      deviceId = device_id;
      resolve();
    });

    player.addListener('not_ready', () => {
      deviceId = null;
    });

    player.connect().then((ok) => {
      if (!ok) {
        clearTimeout(timer);
        reject(new Error(fatal[0] || 'Spotify player refused to connect'));
      }
    });
  });

  try {
    await ready;
  } catch (err) {
    try { player.disconnect(); } catch { /* already gone */ }
    throw err;
  }

  // ── Web API helper (used only to start a specific track) ──
  async function apiPut(path, body) {
    const token = await getToken();
    const res = await fetch(`${API_BASE}${path}`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    // 202 = accepted-but-still-starting, 204 = done. Both are fine.
    if (!res.ok && res.status !== 202 && res.status !== 204) {
      const text = await res.text().catch(() => '');
      throw new Error(`Spotify playback ${res.status}: ${text.slice(0, 180)}`);
    }
  }

  return {
    get deviceId() {
      return deviceId;
    },

    /** Start a single Spotify track URI on this device. */
    async play(uri) {
      if (!uri) throw new Error('No Spotify URI for this track');
      // A fresh play() legitimately reports paused-at-zero for a moment;
      // don't mistake that for the previous track ending.
      suppressEnded = true;
      prevPosition = 0;
      prevPaused = true;
      try {
        await apiPut(`/me/player/play?device_id=${deviceId}`, { uris: [uri] });
      } finally {
        setTimeout(() => { suppressEnded = false; }, 1200);
      }
    },

    async resume() { await player.resume(); },
    async pause()  { await player.pause();  },

    /** @param {number} ms absolute position */
    async seek(ms) { await player.seek(Math.max(0, Math.round(ms))); },

    async setVolume(v) {
      try { await player.setVolume(Math.max(0, Math.min(1, v))); } catch { /* ignore */ }
    },

    /** @returns {Promise<{position:number,duration:number,paused:boolean}|null>} */
    async getState() {
      const s = await player.getCurrentState();
      if (!s) return null;
      return { position: s.position, duration: s.duration, paused: s.paused };
    },

    destroy() {
      destroyed = true;
      try { player.disconnect(); } catch { /* already gone */ }
    },
  };
}
