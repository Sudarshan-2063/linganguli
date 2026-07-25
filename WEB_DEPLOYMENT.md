# Web Deployment Guide (GitHub → Vercel / Netlify)

The project now ships as **one site** with two parts:

| URL | What it is |
|---|---|
| `/` | Forwards straight to the Birthday experience |
| `/birthday/` | The Birthday Cakes project (unchanged) |
| `/player/` | The Cupid Music Player (unchanged) — opened by the **Continue ♪** button after the letter |

Share the root URL of your deployment as the gift link. Nothing about the
Electron desktop app changes — `npm run dev` still works exactly as before.

---

## 1. Push to GitHub

```bash
git init
git add .
git commit -m "Birthday + Cupid Player"
git remote add origin https://github.com/<you>/<repo>.git
git push -u origin main
```

Notes:
- `.env` and `*.p8` are git-ignored (good — keep it that way).
- `audio/*.mp3` is git-ignored. If you want **local songs** available on the
  website (the player's "local" source), either remove that line from
  `.gitignore` or rely on streaming only. Streaming (Spotify / Apple /
  YouTube) needs no audio files in the repo.

## 2. Environment variables

Set these in the Vercel or Netlify dashboard (Project → Settings →
Environment Variables). They are baked in at build time.

| Variable | Needed for | Where to get it |
|---|---|---|
| `VITE_SPOTIFY_CLIENT_ID` | Spotify login + playlists | [Spotify Developer Dashboard](https://developer.spotify.com/dashboard) |
| `VITE_YOUTUBE_API_KEY` | **Required for playback on the web.** Plays Spotify/Apple tracks (title → video lookup) and loads YouTube playlists by URL | Google Cloud Console → enable *YouTube Data API v3* → Credentials → API key |
| `VITE_APPLE_DEVELOPER_TOKEN` | Apple Music login + playlists | Run `npm run apple-token` locally (needs your `.p8`, `APPLE_TEAM_ID`, `APPLE_KEY_ID` in `.env`). Token is valid 180 days |

How playback works on the web: exactly like the desktop app, playlist
*metadata* comes from Spotify / Apple / YouTube, and *audio* comes from
YouTube — on the web via a hidden YouTube player instead of yt-dlp. That's
why `VITE_YOUTUBE_API_KEY` is the one variable you shouldn't skip.

## 3. Spotify redirect URI

In your Spotify app settings, add these **Redirect URIs** (the player page is
its own callback now):

```
https://<your-site>/player/
http://127.0.0.1:5173/player/        ← for local dev
```

## 4. Deploy

**Vercel** — Import the repo. `vercel.json` already sets the build command
(`npm run build`) and output (`dist`). Add the env vars, deploy.

**Netlify** — Import the repo. `netlify.toml` already sets the build command
and publish directory. Add the env vars, deploy.

The yt-dlp download step is skipped automatically on CI (it's Electron-only),
so builds are fast and can't fail on it.

## 5. Test the flow

1. Open the site root → the Birthday intro appears.
2. Tap **Begin** → cake → **Make a Wish** → **To My lady** → scroll the
   scrapbook → envelope → letter unfolds → **Continue ♪** appears.
3. Continue closes the curtains and opens the Cupid Player at `/player/`.
4. In the player: ⚙ settings → pick a service:
   - **YouTube**: paste any public playlist link → load playlist → play.
   - **Spotify**: log in → pick a playlist → play.
   - **Apple**: log in → pick a playlist → play.

## Troubleshooting (web)

- **"YouTube playback is not configured"** — `VITE_YOUTUBE_API_KEY` isn't set
  (or wasn't set at build time; redeploy after adding it).
- **Spotify login bounces back with an error** — the exact redirect URI
  (including the trailing slash) isn't registered in the Spotify dashboard.
- **Apple login fails** — the developer token expired (they last 180 days);
  run `npm run apple-token` again and update the env var, then redeploy.
- **First tap on Play does nothing on a phone** — mobile browsers require a
  user gesture before audio starts; tap Play once more. Subsequent tracks
  play automatically.
