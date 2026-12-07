# Video library and homepage placement

This branch adds `/videos` and a separate **動画管理** section at `/admin/videos`. It is based on `main` at `cce1f4c`, including the previously approved hero and phone contact changes.

## Deploy to the test environment

1. Deploy this branch with the test environment's existing database and authentication configuration. Do not change the production branch or production data.
2. Run `npm run db:migrate` using the test database configuration. The existing database initialization also applies pending migrations automatically. `migrations/0004_videos.sql` adds the videos table. `0005_video_positions.sql` adds independent homepage and introduction positions, preserving the previous first three published homepage selections and beginner videos. These migrations do not modify articles or FAQ data. Both local SQLite and Turso/libSQL are supported.
3. Sign in and open `/admin/videos`. Register actual YouTube URLs when they are ready. No sample videos or fictional testimonials are seeded by this change.
4. Check `/videos` and the homepage at desktop and mobile widths. The homepage video section is hidden until a published video is explicitly selected for homepage placement.

The existing environment variables and database setup described in the main README are reused. This feature does not require a YouTube API key, a new storage service, or an automated import job.

## Register and curate videos

- Register the title, YouTube URL, category, description and display order. New entries default to **下書き**.
- Categories: **はじめての方へ**, **取り付け・使い方**, **機能の実演**, **利用者・導入事例**, **関連動画**.
- TOP and the video page introduction each have independent **左メイン / 右上 / 右下 / 掲載しない** selectors. Each module displays up to three videos at once, with no carousel or thumbnail selector rail. Category and featured placement are independent. Extra beginner videos remain available in the category list. If the main position is empty, the first assigned secondary video fills it.
- **関連動画** is for externally published coverage/reviews. The posting channel name is required and shown publicly, along with a link to the original YouTube video. External videos are curated manually; they are not scraped or automatically imported from YouTube.
- Publishing into an occupied position atomically replaces the previous occupant in that module; it remains in the video library. Saving a draft does not displace published videos. Numeric display order controls category listings, while featured positions control the two curated modules. Partial unique database indexes prevent duplicate published positions.
- A thumbnail is derived from the YouTube video ID. An optional HTTPS thumbnail URL or site-local image path can override it. Duration is optional and entered as `1:30` or `1:02:30`; no guessed length is displayed.
- Saving, unpublishing and deleting invalidate the public homepage, video page and admin listing. Deleting a CMS entry does not delete the original YouTube video.

## Playback and empty states

YouTube players are created only after an explicit play click, using the privacy-enhanced `youtube-nocookie.com` domain and `strict-origin-when-cross-origin` referrer policy. Secondary videos on the library page open in an accessible native dialog, stopping the main player. Closing the dialog or pressing Escape removes its iframe and returns focus to the thumbnail. Homepage secondary videos link to the corresponding video on the library page. Only one video player is active at a time on the library page. A link to watch directly on YouTube remains available when embedding is restricted by the uploader.

With no published videos, `/videos` explains that videos are being prepared and links to the existing usage guide. The homepage does not show an empty video module. Every admin page and videos API operation uses the existing authenticated admin access checks. No existing AI chat behavior is changed.

## Verification for the fixed-layout revision

- `npm test`: 84 tests passed, including SQLite/libSQL migration backfill, ordered placement, occupied-slot replacement, draft isolation, CRUD, fixed featured layout, modal playback cleanup, and extra beginner video availability.
- `next build --webpack`, `tsc --noEmit` and ESLint on changed TypeScript/TSX files: passed.
- Production-mode browser checks passed for both pages at 320, 390, 768, 1024, 1440 and 1920px. They cover the three supplied real YouTube thumbnails, desktop alignment, responsive layouts without horizontal overflow, lazy embeds, modal close/focus behavior, category filters, and independent placement selection and saving in the admin editor. Browser playback uses an iframe stub to check lifecycle without relying on YouTube availability.
- Real video entries are stored only in the ignored local database. The engineer must register them in the test environment CMS separately.
