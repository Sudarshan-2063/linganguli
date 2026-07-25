/**
 * React hook for Spotify playback.
 *
 * Two engines, one interface — identical to useAudioPlayer, so App.jsx and
 * every control in the player UI stay exactly as they were:
 *
 *   'sdk'      Real Spotify audio via the Web Playback SDK. Requires Premium,
 *              a desktop browser and a secure context.
 *   'youtube'  Spotify supplies the playlist metadata; the audio is found on
 *              YouTube and played through an HTML5 Audio element. This is the
 *              original behaviour and the only one that works on phones.
 *
  * We always start on the YouTube engine so nothing ever stalls, then quietly
 * unsupported there), so they start on the YouTube engine with no delay.
 * Desktops try the SDK and quietly fall back if anything at all goes wrong —
 * free account, missing Widevine, network trouble.
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { createStreamAudio } from './streamAudio.js';
import { getAccessToken, isLoggedIn as isSpotifyLoggedIn } from './spotify/auth.js';
import { isWebPlaybackSupported, createSpotifyWebPlayer } from './spotify/webPlayback.js';

export default function useSpotifyPlayer(tracks, playMode = 'normal') {
  const audioRef = useRef(null);
  if (audioRef.current === null) audioRef.current = createStreamAudio();
  const playModeRef = useRef(playMode);
  playModeRef.current = playMode;
  // Shared between prefetch, next(), and onEnded so we play what we warmed
  const nextIdxRef = useRef(null);
  const [trackIndex, setTrackIndex] = useState(0);

  // Reset to track 0 on playlist change, otherwise the stale index can be
  // out of bounds for the new playlist
  const prevTracksRef = useRef(tracks);
  if (prevTracksRef.current !== tracks) {
    prevTracksRef.current = tracks;
    nextIdxRef.current = null;
    setTrackIndex(0);
  }
  const [isPlaying, setIsPlaying] = useState(false);
  // Ref so the async load effect sees the latest value when it resolves,
  // not the one captured when it started
  const isPlayingRef = useRef(false);
  isPlayingRef.current = isPlaying;
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [loading, setLoading] = useState(false);
  const [volume, setVolumeState] = useState(() => {
    const saved = localStorage.getItem('cupid-volume');
    return saved !== null ? parseFloat(saved) : 1;
  });
  const [muted, setMuted] = useState(false);

  // ── Engine selection ──────────────────────────────────────
  // 'youtube' → HTML5 + YouTube audio (always safe, works everywhere)
  // 'sdk'     → real Spotify audio, once the SDK has proved it can run
  //
  // Starts on 'youtube' deliberately: this hook also drives Apple Music and
  // YouTube playlists, so it must never stall waiting on anything Spotify.
  const [engine, setEngine] = useState('youtube');
  const engineRef = useRef(engine);
  engineRef.current = engine;
  const sdkRef = useRef(null);
  // Kept in a ref so SDK callbacks created once still reach the latest handler
  const endedHandlerRef = useRef(() => {});

  const audio = audioRef.current;
  audio.volume = muted ? 0 : volume;
  audio.preload = 'auto';

  const track = tracks[trackIndex] ?? {
    title: 'No track',
    artist: '',
    art: null,
    uri: null,
  };

  // ── Try to upgrade to the Spotify SDK (background, non-blocking) ──
  // Only attempted when the loaded playlist really is Spotify's and the
  // browser stands a chance of running the SDK. If she presses play before
  // it's ready, YouTube audio covers her and nothing is interrupted.
  const sdkTriedRef = useRef(false);

  useEffect(() => {
    if (sdkTriedRef.current || engine === 'sdk') return;
    if (!isWebPlaybackSupported()) return;
    if (!isSpotifyLoggedIn()) return;

    const first = tracks[0];
    const isSpotifyPlaylist =
      typeof first?.uri === 'string' && first.uri.startsWith('spotify:track:');
    if (!isSpotifyPlaylist) return;

    sdkTriedRef.current = true;
    let cancelled = false;

    (async () => {
      try {
        const player = await createSpotifyWebPlayer({
          getToken: getAccessToken,
          volume: muted ? 0 : volume,
          onEnded: () => endedHandlerRef.current(),
          onError: (err) => console.warn('[spotify sdk]', err.message),
        });
        if (cancelled) {
          player.destroy();
          return;
        }
        sdkRef.current = player;
        // Silence the fallback element before handing over
        try { audio.pause(); } catch { /* nothing playing */ }
        setEngine('sdk');
        console.info('[spotify] Web Playback SDK ready — playing real Spotify audio');
      } catch (err) {
        if (cancelled) return;
        console.info(
          `[spotify] Web Playback SDK unavailable (${err.message}) — keeping YouTube audio`
        );
      }
    })();

    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tracks, engine]);

  // Tear the SDK down when the hook unmounts
  useEffect(() => () => {
    if (sdkRef.current) {
      sdkRef.current.destroy();
      sdkRef.current = null;
    }
  }, []);

  // ── Advance to the next track (shared by both engines) ────
  const advance = useCallback(() => {
    if (playModeRef.current === 'repeat') {
      if (engineRef.current === 'sdk') {
        sdkRef.current?.seek(0);
        sdkRef.current?.resume();
      } else {
        audio.currentTime = 0;
        audio.play().catch(() => {});
      }
      return;
    }
    setTrackIndex((prev) => {
      if (nextIdxRef.current !== null && nextIdxRef.current !== prev) {
        return nextIdxRef.current;
      }
      if (playModeRef.current === 'shuffle' && tracks.length > 1) {
        let next;
        do { next = Math.floor(Math.random() * tracks.length); } while (next === prev);
        return next;
      }
      return (prev + 1) % tracks.length;
    });
  }, [tracks.length]);

  endedHandlerRef.current = advance;

  // ── Load track when index, playlist or engine changes ─────
  useEffect(() => {
    if (tracks.length === 0) return;
    const t = tracks[trackIndex];
    if (!t) return;

    let cancelled = false;
    setLoading(true);

    async function loadViaSdk() {
      try {
        // Nothing to start until the user has pressed play at least once —
        // browsers block audio that isn't tied to a gesture.
        if (!isPlayingRef.current) {
          setDuration(0);
          setCurrentTime(0);
          setProgress(0);
          return;
        }
        await sdkRef.current.play(t.uri);
      } catch (err) {
        if (cancelled) return;
        console.error('Spotify SDK playback failed:', err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    async function loadViaYouTube() {
      try {
        const url = t.videoId
          ? await window.cupid.getStreamUrlById(t.videoId)
          : await window.cupid.getStreamUrl(t.title, t.artist);
        if (cancelled) return;
        // setting src triggers loading; an explicit audio.load() would reset it
        audio.src = url;
        if (isPlayingRef.current) {
          audio.play().catch(() => {});
        }
      } catch (err) {
        console.error('Failed to get stream:', err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    if (engine === 'sdk') loadViaSdk();
    else loadViaYouTube();

    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackIndex, tracks, engine]);

  // ── Precompute next index + prefetch surrounding tracks ───
  // (prefetching is a YouTube-only concern; the SDK streams on demand)
  useEffect(() => {
    if (tracks.length === 0) {
      nextIdxRef.current = null;
      return;
    }

    const prefetched = new Set([trackIndex]);
    const prefetch = (idx) => {
      if (engineRef.current === 'sdk') return;
      if (idx < 0 || idx >= tracks.length || prefetched.has(idx)) return;
      const t = tracks[idx];
      if (!t) return;
      prefetched.add(idx);
      if (t.videoId) {
        window.cupid.getStreamUrlById(t.videoId).catch(() => {});
      } else {
        window.cupid.getStreamUrl(t.title, t.artist).catch(() => {});
      }
    };

    let nextIdx;
    if (playMode === 'shuffle' && tracks.length > 1) {
      do {
        nextIdx = Math.floor(Math.random() * tracks.length);
      } while (nextIdx === trackIndex);
    } else {
      nextIdx = (trackIndex + 1) % tracks.length;
    }
    nextIdxRef.current = nextIdx;

    prefetch(nextIdx);

    // Shuffle's second hop is unpredictable, so only look ahead in linear mode
    if (playMode !== 'shuffle') {
      prefetch((trackIndex + 2) % tracks.length);
      prefetch((trackIndex - 1 + tracks.length) % tracks.length);
    }
  }, [trackIndex, tracks, playMode, engine]);

  // ── Progress: audio events (YouTube) ──────────────────────
  useEffect(() => {
    if (engine !== 'youtube') return;

    const onTimeUpdate = () => {
      setCurrentTime(audio.currentTime);
      if (audio.duration) {
        setProgress(audio.currentTime / audio.duration);
      }
    };

    const onLoadedMetadata = () => {
      setDuration(audio.duration);
    };

    const onEnded = () => { endedHandlerRef.current(); };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('ended', onEnded);

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('ended', onEnded);
    };
  }, [tracks.length, engine]);

  // ── Progress: polling (SDK) ───────────────────────────────
  // The SDK pushes state on change only, so poll for a smooth progress bar.
  useEffect(() => {
    if (engine !== 'sdk') return;
    const id = setInterval(async () => {
      const state = await sdkRef.current?.getState();
      if (!state) return;
      const secs = state.position / 1000;
      const total = state.duration / 1000;
      setCurrentTime(secs);
      setDuration(total);
      setProgress(total ? secs / total : 0);
      // Keep the button in sync if playback is changed from elsewhere
      setIsPlaying((was) => (was === !state.paused ? was : !state.paused));
    }, 500);
    return () => clearInterval(id);
  }, [engine]);

  // ── Playback controls ────────────────────────────────────

  const togglePlay = useCallback(() => {
    if (engineRef.current === 'sdk') {
      const player = sdkRef.current;
      if (!player) return;
      if (isPlaying) {
        player.pause();
        setIsPlaying(false);
      } else {
        setIsPlaying(true);
        // First press of the session: nothing is queued on the device yet,
        // so start the current track rather than resuming silence.
        (async () => {
          const state = await player.getState();
          const t = tracks[trackIndex];
          if (!state || state.duration === 0) {
            if (t?.uri) await player.play(t.uri).catch(() => {});
          } else {
            await player.resume().catch(() => {});
          }
        })();
      }
      return;
    }

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.play().catch(() => {});
      setIsPlaying(true);
    }
  }, [isPlaying, tracks, trackIndex]);

  const next = useCallback(() => {
    setTrackIndex((prev) => {
      // Prefer the precomputed next (matches what prefetch warmed)
      if (nextIdxRef.current !== null && nextIdxRef.current !== prev) {
        return nextIdxRef.current;
      }
      if (playModeRef.current === 'shuffle' && tracks.length > 1) {
        let n;
        do { n = Math.floor(Math.random() * tracks.length); } while (n === prev);
        return n;
      }
      return (prev + 1) % tracks.length;
    });
    setIsPlaying(true);
  }, [tracks.length]);

  const prev = useCallback(() => {
    const restart = currentTime > 3;
    if (engineRef.current === 'sdk') {
      if (restart) {
        sdkRef.current?.seek(0);
        setIsPlaying(true);
        return;
      }
    } else if (restart) {
      audio.currentTime = 0;
      setIsPlaying(true);
      return;
    }
    setTrackIndex((p) => (p - 1 + tracks.length) % tracks.length);
    setIsPlaying(true);
  }, [tracks.length, currentTime]);

  const seek = useCallback((fraction) => {
    const clamped = Math.min(Math.max(fraction, 0), 1);
    if (engineRef.current === 'sdk') {
      if (duration) sdkRef.current?.seek(clamped * duration * 1000);
      return;
    }
    if (audio.duration) {
      audio.currentTime = clamped * audio.duration;
    }
  }, [duration]);

  const setVolume = useCallback((v) => {
    const clamped = Math.max(0, Math.min(1, v));
    setVolumeState(clamped);
    audio.volume = clamped;
    sdkRef.current?.setVolume(clamped);
    localStorage.setItem('cupid-volume', clamped);
    if (clamped > 0) setMuted(false);
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((m) => {
      const nextVol = m ? volume : 0;
      audio.volume = nextVol;
      sdkRef.current?.setVolume(nextVol);
      return !m;
    });
  }, [volume]);

  return {
    track,
    trackIndex,
    isPlaying,
    progress,
    duration,
    currentTime,
    togglePlay,
    next,
    prev,
    seek,
    volume,
    setVolume,
    muted,
    toggleMute,
    loading,
  };
}
