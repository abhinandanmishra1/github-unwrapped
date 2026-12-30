# GitHub Unwrapped: cosmic year-in-code video generator

## Intent
Anyone types a GitHub username and gets a cinematic, space-themed video of their year on GitHub, ready to post on LinkedIn, Instagram, WhatsApp status and X. Commits are stars, languages and repos are planets. The point is for it to spread: developers post it, their network sees it, and those people come and make their own. It should feel effortless: one box, one click.

## Goals
- Username only. No sign-in of any kind (no GitHub OAuth, no LinkedIn connect).
- Live in-browser preview within seconds, before any MP4 render.
- Four ready-to-post MP4 sizes from one design:
  - Story 9:16, 1080x1920 (Instagram story/reel, WhatsApp status)
  - Square 1:1, 1080x1080 (LinkedIn, Instagram feed)
  - Portrait 4:5, 1080x1350 (LinkedIn/Instagram feed)
  - Landscape 16:9, 1920x1080 (X/Twitter)
- Private contributions appear when the user has turned on "Include private contributions on my profile" in their GitHub settings. The app explains how to turn it on.
- Sharing: download each size or all of them; on phones, the system share sheet hands the file to LinkedIn, Instagram, WhatsApp or X; on desktop, "Share on LinkedIn" downloads the 4:5 file and opens LinkedIn's post composer with a pre-written caption.
- A command-line renderer (`npm run render -- --user <name>`) that writes all four MP4s.

## Non-goals
- Auto-posting to any platform (WhatsApp Status has no API; Instagram needs business accounts; X charges; LinkedIn needs OAuth, which the user dropped).
- Music (none by default; can be added later).
- Commit-hour stats such as "night owl": the API does not give contribution times cheaply.

## Anti-goals
- Looking like a template or like any existing "unwrapped" product. The visual design is original.
- Text that is unreadable on a phone at story size, or cut off in any format.
- Made-up numbers in a real user's video. Sample data is used only for development and is labelled as such.

## Constraints
- GitHub's GraphQL API needs a token: the server uses one `GITHUB_TOKEN` (no scopes needed for public data) to look up any username.
- MP4 rendering needs Chromium and ffmpeg, so it runs on a Node server or a container, not on serverless functions.
- This build session cannot reach other users' GitHub data, so videos rendered here use the labelled sample dataset.
- Remotion licence: free for individuals and companies of up to 3 people.

## Approaches considered
1. **Remotion (React video) + Next.js, server-rendered MP4** (chosen). One React composition adapts to all four sizes; `@remotion/player` gives the instant preview with the same code; `@remotion/renderer` makes pixel-identical MP4s. Trade-off: rendering needs a real server.
2. Canvas/WebGL recorded in the browser (MediaRecorder). No server, but output is WebM at uneven frame rates, Instagram/WhatsApp reject or re-encode it, and quality depends on the visitor's device.
3. Python/ffmpeg scene generation (MoviePy). Server-only, no live preview, and a far weaker animation toolkit.

## The design

### Website (Next.js App Router)
1. `/`: a slowly drifting starfield, the headline, one username field and a year picker (defaults to 2026), with a small note on how to include private contributions.
2. `/u/[username]?year=2026`: the live preview in a Player, size tabs (Story, Square, Portrait, Landscape) that switch the preview's shape, "Download MP4" per size, "Download all", "Share" (Web Share API with the file when available) and "Share on LinkedIn". A stats summary sits beside the player. Open Graph tags carry a still frame for link previews.
3. API routes:
   - `GET /api/stats/[username]?year=`: normalized stats JSON, cached for 1 hour.
   - `POST /api/render`, body `{username, year, format}`: starts a render job and returns its id; renders are queued one at a time and cached on disk by username+year+format.
   - `GET /api/render/[id]`: progress and, when done, the download URL.
   - `GET /api/video/[file]`: streams the finished MP4.
4. Errors: unknown user, zero contributions (a "quiet year" variant still renders), GitHub rate limit, and render failure each get a plain message.

### Data
GraphQL `user(login)`: name, login, avatarUrl, followers, and `contributionsCollection(from, to)` with totals for commits, PRs, issues, reviews, `restrictedContributionsCount` (private), the contribution calendar, and `commitContributionsByRepository(maxRepositories: 10)` with each repo's stars and primary language. Languages come from the user's owned repos (language sizes summed). Derived stats, computed in pure, tested functions:
- total contributions
- active days
- longest streak (with its dates)
- best day
- best month
- weekday distribution
- weekend share
- top 5 languages with shares and GitHub colours
- top 5 repos

A persona is chosen from those stats by fixed rules (for example Streak Machine, Weekend Warrior, Polyglot Explorer, PR Machine, Steady Orbit).

### Video (30 fps, about 30 seconds)
1. **Warp jump** (about 4 s): stars stretch into light streaks, then "<Name>'s 2026 in code" with the avatar, or initials if the image is unavailable.
2. **Commit galaxy** (about 7 s): each day of the year is a star on a spiral arm by month, brightness and size by contribution count; the total counts up.
3. **Language solar system** (about 5 s): a glowing core with the top languages as orbiting planets, sized by share and coloured by language, with labels.
4. **Repo constellation** (about 5 s): top repos as stars joined into a constellation, each with its contribution count and stars.
5. **Comet and supernova** (about 5 s): the longest streak as a comet with its day count; the best day as a supernova burst with its count.
6. **Finale** (about 4 s): the persona as a constellation title, a stats card (contributions, PRs, active days, streak) and the site URL.

Layout is driven by the format: shared scene logic with a per-format layout (safe margins, font scale, landscape uses side-by-side layouts). Fonts are bundled from npm (`@fontsource`) so rendering never needs the network. Randomness uses a seed from the username, so a given user's video is the same every time.

### Calls made by Claude (change any of these)
- No music.
- 2026 is the default year, and earlier years can be picked.
- A 1-hour stats cache and on-disk MP4 cache.
- One render at a time.
- Deployment target to be decided later, with approval (a Docker image on any container host).

## Left to the builder
Exact colour palette, typefaces, easing curves, scene timings within the roughly 30 s total, persona thresholds, and caption wording.
