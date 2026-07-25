/**
 * Stream audio element factory.
 *
 * In Electron, streaming tracks resolve to real audio URLs (yt-dlp via the
 * cupid-audio:// protocol) and play through a normal HTML5 Audio element.
 *
 * In the browser build there is no yt-dlp, so `web-bridge.js` resolves
 * tracks to "youtube:<videoId>" URLs instead, and this module provides a
 * drop-in replacement for the Audio element that plays them through a
 * hidden YouTube IFrame player.
 *
 * The facade implements exactly the surface useSpotifyPlayer.js uses:
 *   .src (setter), .volume, .preload, .currentTime (get/set), .duration,
 *   .play(), .pause(), .load(), addEventListener/removeEventListener for
 *   'timeupdate' | 'loadedmetadata' | 'ended' | 'play' | 'pause'
 *
 * The player hook code itself is completely unchanged.
 */

let iframeApiPromise = null;

function loadIframeApi() {
  if (window.YT?.Player) return Promise.resolve();
  if (iframeApiPromise) return iframeApiPromise;

  iframeApiPromise = new Promise((resolve) => {
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve();
    };
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(s);
  });
  return iframeApiPromise;
}

class YouTubeIframeAudio {
  constructor() {
    this._listeners = {};
    this._volume = 1;
    this._src = '';
    this._videoId = null;
    this._player = null;
    this._playerReady = false;
    this._readyPromise = null;
    this._wantPlay = false;
    this._duration = 0;
    this._timer = null;
    this._loadSeq = 0;
    this.preload = 'auto';
  }

  // ── EventTarget-ish ─────────────────────────────────────
  addEventListener(type, fn) {
    (this._listeners[type] ||= new Set()).add(fn);
  }

  removeEventListener(type, fn) {
    this._listeners[type]?.delete(fn);
  }

  _emit(type) {
    this._listeners[type]?.forEach((fn) => {
      try { fn(); } catch { /* listener error */ }
    });
  }

  // ── src / volume / time properties ──────────────────────
  get src() { return this._src; }

  set src(value) {
    this._src = String(value ?? '');
    const id = this._src.startsWith('youtube:') ? this._src.slice('youtube:'.length) : null;
    this._videoId = id;
    this._duration = 0;
    if (id) this._loadVideo(id);
  }

  get volume() { return this._volume; }

  set volume(v) {
    this._volume = Math.max(0, Math.min(1, v));
    if (this._playerReady) {
      try { this._player.setVolume(this._volume * 100); } catch { /* not ready */ }
    }
  }

  get currentTime() {
    if (!this._playerReady) return 0;
    try { return this._player.getCurrentTime() || 0; } catch { return 0; }
  }

  set currentTime(t) {
    if (!this._playerReady) return;
    try { this._player.seekTo(t, true); } catch { /* not ready */ }
  }

  get duration() {
    if (this._duration) return this._duration;
    if (!this._playerReady) return 0;
    try { return this._player.getDuration() || 0; } catch { return 0; }
  }

  get paused() {
    if (!this._playerReady) return true;
    try { return this._player.getPlayerState() !== window.YT.PlayerState.PLAYING; } catch { return true; }
  }

  // ── Media element methods ────────────────────────────────
  load() { /* loading is handled by the src setter */ }

  play() {
    this._wantPlay = true;
    // Keep the fast path synchronous so playback stays inside the user
    // gesture (matters for mobile autoplay policies).
    if (this._playerReady && this._videoId) {
      try { this._player.playVideo(); } catch { /* not ready */ }
      return Promise.resolve();
    }
    return this._ensurePlayer()
      .then(() => {
        if (this._wantPlay && this._videoId) {
          try { this._player.playVideo(); } catch { /* not ready */ }
        }
      })
      .catch(() => {});
  }

  pause() {
    this._wantPlay = false;
    if (this._playerReady) {
      try { this._player.pauseVideo(); } catch { /* not ready */ }
    }
  }

  // ── Internals ────────────────────────────────────────────
  async _loadVideo(videoId) {
    const seq = ++this._loadSeq;
    await this._ensurePlayer();
    if (seq !== this._loadSeq) return; // superseded by a newer src

    try {
      if (this._wantPlay) {
        this._player.loadVideoById(videoId);
      } else {
        this._player.cueVideoById(videoId);
      }
      this._player.setVolume(this._volume * 100);
    } catch { /* player torn down */ }
  }

  _ensurePlayer() {
    if (this._readyPromise) return this._readyPromise;

    this._readyPromise = (async () => {
      await loadIframeApi();

      // Hidden host for the iframe. Kept in the DOM (not display:none) so
      // playback keeps running; visually and interactively inert.
      const host = document.createElement('div');
      host.setAttribute('aria-hidden', 'true');
      host.style.cssText =
        'position:fixed;right:0;bottom:0;width:200px;height:200px;' +
        'opacity:0.001;pointer-events:none;z-index:-1;overflow:hidden;';
      const inner = document.createElement('div');
      host.appendChild(inner);
      document.body.appendChild(host);
      this._host = host;

      await new Promise((resolve) => {
        this._player = new window.YT.Player(inner, {
          width: 200,
          height: 200,
          playerVars: {
            playsinline: 1,
            controls: 0,
            disablekb: 1,
            rel: 0,
            origin: window.location.origin,
          },
          events: {
            onReady: () => resolve(),
            onStateChange: (e) => this._onStateChange(e),
            onError: () => {
              // Unplayable/blocked video — behave like a finished track so
              // the playlist advances instead of stalling.
              this._stopTimer();
              this._emit('ended');
            },
          },
        });
      });

      this._playerReady = true;
      try { this._player.setVolume(this._volume * 100); } catch { /* ignore */ }
    })();

    return this._readyPromise;
  }

  _onStateChange(e) {
    const S = window.YT.PlayerState;
    switch (e.data) {
      case S.PLAYING: {
        const d = this._player.getDuration();
        if (d && d !== this._duration) {
          this._duration = d;
          this._emit('loadedmetadata');
        }
        this._startTimer();
        this._emit('play');
        break;
      }
      case S.CUED: {
        const d = this._player.getDuration();
        if (d) {
          this._duration = d;
          this._emit('loadedmetadata');
        }
        break;
      }
      case S.PAUSED:
        this._stopTimer();
        this._emit('pause');
        break;
      case S.ENDED:
        this._stopTimer();
        this._emit('ended');
        break;
      default:
        break;
    }
  }

  _startTimer() {
    this._stopTimer();
    this._timer = setInterval(() => this._emit('timeupdate'), 250);
  }

  _stopTimer() {
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
  }
}

/**
 * Returns the audio element the streaming player should use:
 * a real Audio element in Electron, a YouTube-backed facade on the web.
 */
export function createStreamAudio() {
  if (window.cupid?.isWeb) {
    return new YouTubeIframeAudio();
  }
  return new Audio();
}
