# VPC — Virtual Private Collection

Frontend of a private media collection: music, films and series, and photos in one dark, quiet interface. React 19 + TypeScript + Vite.

This repository contains only the browser client. It talks to a separate REST gateway configured via `VITE_API_URL` (JWT auth, JSON envelopes, presigned S3 uploads). Without a running gateway the app shows a "Library unavailable" screen.

**Languages:** [English](#english) · [Русский](#русский)

---

## English

### What this repo is

A single-page React application (Vite, React Router 7, plain CSS) that renders the whole VPC experience: authentication, catalogue browsing, the music player, video shelf, photo library, playlists, profile settings and curator/admin tools. The UI is written in English; themes and animation preferences are stored locally per device.

### Features

#### Accounts and roles

- Login and registration against the gateway; the JWT session is persisted and restored on reload. Every request has a 20-second timeout.
- Three roles: `USER` (listens, builds playlists, rates video), `MODERATOR` (manages the catalogue and video/photo content), `ADMIN` (also manages user accounts). Roles shape the UI; enforcement belongs to the gateway.
- Profile page: edit username, email, avatar and password, view account metadata.
- Users page (`ADMIN` only): list accounts, filter by username or email on the server, edit username/email/role.

#### Music library

- **Browse** — home screen with search across tracks, artists and releases, plus quick sections for artists, releases, tracks and genres.
- Catalogue pages for tracks, albums (split into Albums, Singles & EPs, Demo albums), artists and genres, with search and detail pages. Detail pages remember navigation history for the back link.
- Catalogue vocabulary follows the API: a *band* is the artist on a release, *musicians* are the people inside a band.

#### Player

- Play/pause, seeking, queue, volume with mute, shuffle, repeat (off / queue / one).
- Streaming from S3; tracks that carry a video file show a video preview in the artwork area with the same controls.
- **Lyrics/subtitles panel** on the right: opens automatically when a track plays, lists timed WebVTT cues, highlights the current line, follows playback, seeks on click and can expand to full screen. When no text is attached it shows an empty state.
- Live audio visualizer (beat bars in the artwork and subtitles panel) that pauses when the user prefers reduced motion or disabled animations.
- Playback state sync via `/api/me/playback-state`: queue, current track, position, shuffle and repeat are restored on the next visit and pushed periodically, on pause/track change and via beacon on tab close.

#### Uploading and editing music

- Track upload: audio or video file (MP3, M4A, FLAC, WAV, OGG, MP4, WebM) plus optional subtitles as `.vtt`, `.lrc` or plain text (plain lines are spread evenly across the track duration; LRC/WebVTT keep their own timings). Upload goes presign → S3 → `PUT /api/tracks/{id}/media` with XHR progress. WAV files are converted to FLAC (lossless) by the gateway in the background.
- When no subtitles are attached, the form can look for lyrics automatically: an optional LRCLIB online lookup and an optional ASR transcription request to the gateway (with spoken-language selection) run before upload; results are converted to VTT and attached to the track.
- A track always needs a band and a release; bands, releases and genres can be created right from the track form.
- Track editing can replace audio, replace subtitles or remove them without touching metadata.
- **Release form** has a built-in collapsible track uploader that uses the same fields as the standard track form, plus a lyrics text field that is converted to VTT and attached with the track; the same LRCLIB/ASR auto-lyrics options are available there.
- **Bulk upload** (Manage → Tracks → Bulk upload):
  - add many files or a whole folder by drag-and-drop or picker; titles are derived from filenames, sidecar `.vtt`/`.lrc`/`.txt` files are matched to audio by base name;
  - lyrics are resolved in priority order: sidecar file → manual edit → embedded tags (read in the browser with `music-metadata`) → LRCLIB online lookup → optional gateway transcription (ASR) with language selection;
  - per-row statuses/progress, inline lyrics editor, configurable concurrency (2/4/6/8), stop/upload remaining, shared band/release/genres for the whole batch.

#### Video

- **Video** screen with search over films and series.
- Films: title, description, release year, poster, backdrop, video file, subtitles, 1–10 user rating with average, and multiple voiceovers (full video replacement or an audio track over the original stream, each with its own optional subtitles).
- Series: seasons and episodes with the same media/rating handling per episode.
- **Streaming** uses HLS (`hls.js`, with native HLS on Safari and a fallback to the direct file URL): the gateway packages uploads into an adaptive master playlist; while it is still processing, the watch page polls for readiness and shows the HLS status on the film/episode page. Once HLS is ready, voiceovers are selected as audio tracks inside the master playlist.
- **Subtitles manager** for films and episodes: add standalone subtitle tracks (name, language, `.vtt`/`.lrc`/plain text), list and delete them; all tracks are exposed in the player.
- Watch page: built-in video player with subtitle tracks, audio/voiceover selector, rating card, and stream URLs loaded from the gateway.
- Moderators can create, edit, upload/replace media and subtitles, and delete films, series, seasons, episodes, voiceovers and subtitle tracks.

#### Photos

- Albums (title, description, cover) and photos; bulk multi-photo upload with progress; formats JPEG, PNG, WebP, GIF, BMP are resized and compressed by the server after upload.
- All photos grid and album pages, sorted by taken date.
- Lightbox viewer with keyboard navigation (arrows, Esc), dimensions/date caption, edit and delete actions.
- Photo metadata editing: title, description, album assignment, taken-at date; an existing photo's thumbnail can be rebuilt on demand.

#### Playlists

- Server-backed playlists: create, rename, delete, add and remove tracks through a searchable picker.
- Default **Liked songs** playlist driven by the heart button on every track row; custom playlists appear in the sidebar with track counts.

#### Catalogue management (`MODERATOR`, `ADMIN`)

- Manage screen with tabs for Tracks, Releases, Bands, Genres and Musicians: create, edit and delete records, with searchable pickers for genres, musicians and tracks.
- Deleting a track also clears its S3 media.
- Image uploads for covers, posters, backdrops, avatars and band/musician photos go through the gateway upload flow with presets (cover, poster, backdrop, avatar); the server resizes/compresses the image, and a generated cover fallback is shown when no image is set.
- Release pages can build and download a ZIP archive of the release (`Download ZIP`: the client starts the export, polls progress and opens the archive when it is ready).

#### Downloads (`MODERATOR`, `ADMIN`)

- Server-side torrent downloads page (Studio → Downloads): add a magnet link or a `.torrent` file (optionally paused), watch progress, state, speeds, ETA, seeds/leechers, filter by All/Downloading/Completed/Paused/Active/Inactive/Stalled/Errored, pause/resume and remove (with an option to delete the downloaded files from disk). The list refreshes every 5 seconds.
- Finished downloads can be added to the video library directly: the torrent name is parsed for title, year, season and episode (`S02E05`, `2x05`, quality tags stripped) as editable defaults; the client copies the file into storage via the gateway, creates a film or a series/season/episode (existing or new series) and attaches the packaged media.

#### Interface and appearance

- Navigation: Browse, Video, Photos, Playlists, Liked songs, custom playlists, and a Studio group (Moderating, Downloads, Users). Collapsible sidebar remembered in `localStorage`; account menu with profile link and sign-out; responsive mobile layout.
- Appearance settings on the Profile page: three built-in palettes (Lagoon, Amber, Burgundy) plus a custom palette (background, panels, accent), and an interface-animations toggle that also respects the OS `prefers-reduced-motion` setting. Stored per device.
- Shared form primitives (`src/components/Form.tsx`: `Field`, `FieldRow`, `FormError`, `FormActions`, `TextField`, `TextAreaField`, `SelectField`, `FormMore`) are used across every dialog in the app.

### Tech stack

- React 19, TypeScript, Vite 8, React Router 7, plain CSS.
- `music-metadata` for reading audio tags/lyrics in the browser, `hls.js` for HLS video playback.
- No state or UI libraries: auth, library, player and appearance are React contexts; forms use native controls and custom dropdowns/pickers.

### Project layout

```
src/
  api.ts            gateway client (fetch/XHR, presigned uploads, timeout)
  auth.tsx          session/auth context
  library.tsx       catalogue data context
  player.tsx        audio engine, queue, playback sync
  appearance.tsx    themes, custom palette, motion preferences
  types.ts          shared domain types
  pages/            route screens (Browse, Tracks, Albums, Artists, Genres,
                    Playlists, Playlist, Video, Movie, Series, Watch,
                    Photos, PhotoAlbum, Downloads, Manage, Users, Profile, Auth)
  components/       layout, player bar, video player, subtitles panel/manager,
                    forms, pickers, modals
  lib/              formatting, subtitles/LRC parsing, media duration probing,
                    image preparation, lyrics lookup/auto-lyrics, bulk-upload
                    scanning, torrent release-name parsing
```

### Running locally

```bash
npm install
cp .env.example .env   # set VITE_API_URL to your gateway
npm run dev
```

`.env.example` uses `VITE_API_URL=https://vpc.com`.

| Script | Purpose |
| --- | --- |
| `npm run dev` | Vite dev server |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build |
| `npm run typecheck` | TypeScript type checking |

### Known limitations

- Roles are UI-only guards; real authorization is enforced by the gateway.
- Playback sync is polling/beacon based ("last writer wins"), with no push channel.
- The interface is English-only; appearance preferences are per-device.
- Some lists follow the order returned by the gateway (no client-side sorting for the catalogue).
- Replacing a photo does not remove the previous object from storage (no image-delete endpoint on the gateway).

---

## Русский

### Что это за репозиторий

Одностраничное React-приложение (Vite, React Router 7, обычный CSS), реализующее весь интерфейс VPC: авторизацию, каталог, музыкальный плеер, видеополку, фотобиблиотеку, плейлисты, настройки профиля и инструменты модератора/администратора. Содержит только клиентскую часть; серверная часть — отдельный REST-шлюз, адрес которого задаётся через `VITE_API_URL` (JWT, JSON-конверты, загрузка в S3 по presigned-ссылкам). Без запущенного шлюза приложение показывает экран «Library unavailable». Интерфейс на английском; тема и анимации сохраняются локально на устройстве.

### Возможности

#### Аккаунты и роли

- Вход и регистрация через шлюз; JWT-сессия сохраняется и восстанавливается после перезагрузки. Таймаут каждого запроса — 20 секунд.
- Три роли: `USER` (слушает, собирает плейлисты, ставит оценки видео), `MODERATOR` (управляет каталогом, видео и фото), `ADMIN` (также управляет пользователями). Роли ограничивают только интерфейс, реальная проверка — на стороне шлюза.
- Профиль: изменение имени пользователя, email, аватара и пароля, просмотр метаданных аккаунта.
- Страница Users (только `ADMIN`): список пользователей, серверный фильтр по имени/email, изменение имени, email и роли.

#### Музыкальная библиотека

- **Browse** — главный экран с поиском по трекам, исполнителям и релизам и быстрыми секциями исполнителей, релизов, треков и жанров.
- Разделы треков, релизов (альбомы, синглы/EP, демо-альбомы), исполнителей и жанров с поиском и страницами деталей. Ссылка «назад» помнит историю переходов.
- Терминология соответствует API: *band* — исполнитель релиза, *musicians* — люди внутри группы.

#### Плеер

- Воспроизведение/пауза, перемотка, очередь, громкость с mute, перемешивание, повтор (выкл / очередь / один трек).
- Потоковое воспроизведение из S3; треки с видеофайлом показывают видеопревью в области обложки с теми же элементами управления.
- **Панель текстов/субтитров** справа: открывается автоматически при старте трека, показывает синхронизированные строки WebVTT, подсвечивает текущую, следует за воспроизведением, перематывает по клику и разворачивается на весь экран. Если текста нет — показывает пустое состояние.
- Визуализатор звука (полосы в области обложки и панели субтитров), отключаемый при reduced motion или выключенных анимациях.
- Синхронизация состояния воспроизведения через `/api/me/playback-state`: очередь, текущий трек, позиция, shuffle и repeat восстанавливаются при следующем визите и периодически отправляются на сервер, при паузе/смене трека и beacon-запросом при закрытии вкладки.

#### Загрузка и редактирование музыки

- Загрузка трека: аудио- или видеофайл (MP3, M4A, FLAC, WAV, OGG, MP4, WebM) и опциональные субтитры `.vtt`, `.lrc` или обычный текст (простые строки равномерно распределяются по длительности трека; LRC/WebVTT сохраняют своё время). Загрузка идёт по схеме presign → S3 → `PUT /api/tracks/{id}/media` с прогрессом через XHR. WAV-файлы шлюз в фоне конвертирует в FLAC (без потерь).
- Если субтитры не приложены, форма может искать текст автоматически: опциональный онлайн-поиск LRCLIB и опциональная транскрибация (ASR) через шлюз с выбором языка выполняются до загрузки; результат преобразуется в VTT и прикрепляется к треку.
- У трека обязательно должны быть исполнитель (band) и релиз; исполнителей, релизы и жанры можно создать прямо из формы трека.
- Редактирование трека позволяет заменить аудио, заменить или удалить субтитры, не затрагивая метаданные.
- **Форма релиза** содержит встроенный сворачиваемый загрузчик треков с теми же полями, что и обычная форма трека, плюс поле текста песни, который преобразуется в VTT и прикрепляется к треку; там же доступны те же опции авто-поиска текста (LRCLIB/ASR).
- **Массовая загрузка** (Manage → Tracks → Bulk upload):
  - добавление множества файлов или целой папки перетаскиванием либо через выбор файлов; названия берутся из имён файлов, рядом лежащие `.vtt`/`.lrc`/`.txt` сопоставляются с аудио по базовому имени;
  - текст определяется по приоритету: файл рядом → ручное редактирование → встроенные теги (читаются в браузере через `music-metadata`) → онлайн-поиск LRCLIB → опциональная транскрибация (ASR) через шлюз с выбором языка;
  - статусы и прогресс по каждой строке, встроенный редактор текста, настраиваемая параллельность (2/4/6/8), остановка/дозагрузка оставшихся, общие исполнитель, релиз и жанры для всей партии.

#### Видео

- Экран **Video** с поиском по фильмам и сериалам.
- Фильмы: название, описание, год, постер, фон, видеофайл, субтитры, пользовательская оценка 1–10 со средним значением и несколько озвучек (полная видеозамена или аудиодорожка поверх оригинального потока, у каждой — свои опциональные субтитры).
- Сериалы: сезоны и эпизоды с той же работой с медиа и оценками.
- **Потоковое воспроизведение** построено на HLS (`hls.js`, с нативной поддержкой HLS в Safari и откатом на прямую ссылку на файл): шлюз упаковывает загрузки в адаптивный master-playlist; пока идёт обработка, страница просмотра опрашивает готовность, а на странице фильма/эпизода показывается статус HLS. После готовности HLS озвучки выбираются как аудиодорожки внутри master-playlist.
- **Менеджер субтитров** для фильмов и эпизодов: добавление отдельных дорожек субтитров (название, язык, `.vtt`/`.lrc`/обычный текст), список и удаление; все дорожки доступны в плеере.
- Страница просмотра: встроенный видеоплеер с дорожками субтитров, выбором озвучки, карточкой оценки; ссылки на поток запрашиваются у шлюза.
- Модераторы могут создавать, редактировать, загружать/заменять медиа и субтитры, удалять фильмы, сериалы, сезоны, эпизоды, озвучки и дорожки субтитров.

#### Фото

- Альбомы (название, описание, обложка) и фотографии; массовая загрузка нескольких фото с прогрессом; форматы JPEG, PNG, WebP, GIF, BMP уменьшаются и сжимаются сервером после загрузки.
- Общая сетка фотографий и страницы альбомов, сортировка по дате съёмки.
- Просмотрщик (lightbox) с клавиатурной навигацией (стрелки, Esc), подписью с датой и размерами, редактированием и удалением.
- Редактирование метаданных фото: название, описание, альбом, дата съёмки; превью существующего фото можно перестроить по запросу.

#### Плейлисты

- Серверные плейлисты: создание, переименование, удаление, добавление и удаление треков через поиск.
- Плейлист по умолчанию **Liked songs** наполняется кнопкой-сердцем в каждой строке трека; пользовательские плейлисты отображаются в сайдбаре с количеством треков.

#### Управление каталогом (`MODERATOR`, `ADMIN`)

- Экран Manage с вкладками Tracks, Releases, Bands, Genres, Musicians: создание, редактирование и удаление записей, поисковые списки для жанров, музыкантов и треков.
- Удаление трека также очищает его медиа в S3.
- Загрузка изображений для обложек, постеров, фонов, аватаров и фото групп/музыкантов идёт через загрузочный поток шлюза с пресетами (cover, poster, backdrop, avatar); сервер сам уменьшает и сжимает изображение, а если изображения нет, показывается сгенерированная обложка.
- На странице релиза можно собрать и скачать ZIP-архив релиза (`Download ZIP`: клиент запускает экспорт, опрашивает прогресс и открывает архив, когда он готов).

#### Загрузки (`MODERATOR`, `ADMIN`)

- Страница серверных торрент-загрузок (Studio → Downloads): добавление magnet-ссылки или `.torrent`-файла (в том числе на паузе), прогресс, состояние, скорости, ETA, сиды/личи, фильтры All/Downloading/Completed/Paused/Active/Inactive/Stalled/Errored, пауза/возобновление и удаление (с опцией удалить скачанные файлы с диска). Список обновляется каждые 5 секунд.
- Завершённые загрузки можно сразу добавить в видеобиблиотеку: из имени торрента извлекаются название, год, сезон и эпизод (`S02E05`, `2x05`, качественные теги отбрасываются) как редактируемые значения по умолчанию; клиент копирует файл в хранилище через шлюз, создаёт фильм или сериал/сезон/эпизод (в существующем или новом сериале) и прикрепляет упакованное медиа.

#### Интерфейс и оформление

- Навигация: Browse, Video, Photos, Playlists, Liked songs, пользовательские плейлисты и группа Studio (Moderating, Downloads, Users). Сворачиваемый сайдбар запоминается в `localStorage`; меню аккаунта со ссылкой на профиль и выходом; адаптивная мобильная вёрстка.
- Настройки оформления в профиле: три встроенные палитры (Lagoon, Amber, Burgundy) и пользовательская палитра (фон, панели, акцент), а также переключатель анимаций, учитывающий системную настройку `prefers-reduced-motion`. Хранятся на устройстве.
- Общие компоненты форм (`src/components/Form.tsx`: `Field`, `FieldRow`, `FormError`, `FormActions`, `TextField`, `TextAreaField`, `SelectField`, `FormMore`) используются во всех диалогах приложения.

### Стек

- React 19, TypeScript, Vite 8, React Router 7, обычный CSS.
- `music-metadata` для чтения аудиотегов и текстов песен в браузере, `hls.js` для воспроизведения HLS-видео.
- Без библиотек состояния и UI: авторизация, каталог, плеер и оформление — React-контексты; формы на нативных контролах и собственных выпадающих списках/пикерах.

### Структура проекта

```
src/
  api.ts            клиент шлюза (fetch/XHR, presigned-загрузки, таймаут)
  auth.tsx          контекст сессии и авторизации
  library.tsx       контекст данных каталога
  player.tsx        аудиодвижок, очередь, синхронизация воспроизведения
  appearance.tsx    темы, пользовательская палитра, настройки анимаций
  types.ts          общие типы предметной области
  pages/            экраны (Browse, Tracks, Albums, Artists, Genres,
                    Playlists, Playlist, Video, Movie, Series, Watch,
                    Photos, PhotoAlbum, Downloads, Manage, Users, Profile, Auth)
  components/       layout, плеер, видеоплеер, панель/менеджер субтитров,
                    формы, пикеры, модалки
  lib/              форматирование, разбор субтитров/LRC, определение длительности,
                    подготовка изображений, поиск/авто-подбор текстов, разбор
                    массовой загрузки, разбор имён торрент-релизов
```

### Запуск

```bash
npm install
cp .env.example .env   # укажите VITE_API_URL вашего шлюза
npm run dev
```

В `.env.example` указано `VITE_API_URL=https://vpc.com`.

| Скрипт | Назначение |
| --- | --- |
| `npm run dev` | Dev-сервер Vite |
| `npm run build` | Продакшн-сборка в `dist/` |
| `npm run preview` | Локальный запуск продакшн-сборки |
| `npm run typecheck` | Проверка типов TypeScript |

### Известные ограничения

- Роли — только ограничения интерфейса; реальная авторизация выполняется шлюзом.
- Синхронизация воспроизведения основана на опросе/beacon («побеждает последний писавший»), без push-канала.
- Интерфейс только на английском; настройки оформления хранятся на устройстве.
- Часть списков выводится в порядке, который вернул шлюз (клиентской сортировки каталога нет).
- При замене фото старый объект остаётся в хранилище (у шлюза нет эндпоинта удаления изображений).
