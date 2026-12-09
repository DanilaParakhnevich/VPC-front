# VPC — Virtual Private Collection

**Your own music shelf. Bordeaux-dark, quiet, no recommendations, no endless feeds.**

VPC is the frontend of a private music collection. Not a streaming service — a catalogue you own: tracks, artists, releases, genres and playlists, all served by your gateway and governed by roles.

## Why it exists

- Listen to your own music in one place instead of ten apps.
- Keep the catalogue tidy: artists → releases → tracks → genres.
- Split access by role: listener, catalogue moderator, administrator.
- Upload tracks with audio or video plus subtitles, then stream them from S3.

Photos and the Video shelf are placeholders for now — music comes first, though a track can carry a video file and play it right in the player.

## What it does

- JWT login and registration, profile and account editing.
- Library: tracks, artists, albums, singles/EPs, demo albums, genres.
- Artist profiles carry genres and lineup links, managed from the band side.
- Player: play/pause, seeking, queue, volume with mute, shuffle, repeat (off / queue / one), streaming with Range requests. Tracks with a video file show a video preview, with the same controls.
- Subtitles live in a collapsible right-side panel, open by default as soon as a track plays (toggle with the CC button): a synced list of WebVTT lines where the current line is highlighted, any line jumps playback, and the panel opens full-window for a quieter read. Clicking a line seeks; the panel follows the track.
- Playback state sync via `/api/me/playback-state`: the queue, current track and position are restored on the next visit and pushed every few seconds (plus on pause, track change and tab close).
- Track upload: audio or video file plus optional WebVTT subtitles (presign → S3 → attach via `PUT /api/tracks/{id}/media`), with upload progress via XHR; every track must name an artist and a release of any type. The gateway computes each track's duration from the uploaded file, so the form asks for no timing at all. A new track is never created without media.
- Releases can be assembled in one pass: the release form has its own collapsible track uploader, so a full album can be posted without leaving the modal.
- Artists, genres and releases can be created right inside the track form, then pick up instantly in the selects.
- Detail pages remember how you got there — the back link returns to the previous page (for example, an album opened from an artist goes back to that artist), falling back to the section list on direct visits.
- The left sidebar collapses to the screen edge and reopens from its edge tab; navigation shows live counts, and the account menu plus section switcher sit at the bottom. Music opens on Playlists, and the last used section is remembered in `localStorage`.
- Manage keeps the API's vocabulary: a band is the artist on a release, musicians are the people inside it.
- Genres, musicians and tracks are picked through searchable lists, so long catalogues stay usable.
- Track editing can replace audio and subtitles, or clear the text entirely, without touching the metadata.
- Image uploads: avatars, band/musician photos and release/playlist covers go through `POST /api/media/photos/upload-url` → `PUT` to S3, and the returned `publicUrl` is saved on the entity. Existing `imageUrl`/`avatarUrl` values still render, with a generated fallback.
- User management with server-side username/email filters; every request has a 20-second timeout so the UI never hangs on a dead gateway.
- Server-backed playlists (`/api/me/playlists`): create, rename, delete, add/remove tracks, with per-playlist track counts in the sidebar. The default `Liked Songs` playlist is created by the gateway and fed by the like button on every track row.
- Catalogue CRUD for tracks, releases, artists, genres and musicians; deleting a track also clears its S3 media.
- Roles: `USER` listens and builds playlists; `MODERATOR` curates the whole catalogue; `ADMIN` also manages accounts.
- Custom selects, mobile layout, keyboard accessibility.

## Stack

React 19 · TypeScript · Vite 8 · React Router 7 · plain CSS.  
Backend — a REST gateway (see `FRONTEND_API.md`): JWT, JSON envelopes, S3 for media.

## Running it

```bash
npm install
cp .env.example .env   # VITE_API_URL=http://100.99.140.75:8080
npm run dev
```

A gateway must be running at `VITE_API_URL`. Without it the app shows a "Library unavailable" screen.

| Script | What it does |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | Type checking |

## Honest limitations

- Playback sync is polling-based and "last writer wins"; there is no push channel or active-device concept.
- Playlists belong to the signed-in account; somebody else's playlist answers `404`.
- Video files play from the track player as a preview; there is no separate video library view yet.
- Replacing a photo leaves the old object in the bucket; the gateway has no image-delete endpoint.
- The API has no sorting parameters; lists follow the order the gateway returns.
- Roles only shape the UI: the gateway does not enforce them, that belongs to the backend.
