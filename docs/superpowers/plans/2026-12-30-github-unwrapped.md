# GitHub Unwrapped Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A username-only web app and CLI that turn a GitHub user's year into a ~30 s space-themed MP4 in four social sizes.

**Architecture:** One Next.js app. Pure stats code (`src/lib`) feeds one Remotion composition (`src/video`) that adapts its layout to four formats. The browser previews it live with `@remotion/player`; a Node render service (`src/server`) bundles once, renders MP4s with `@remotion/renderer`, caches them on disk and is used both by API routes and by a CLI.

**Tech Stack:** Next.js 16 (App Router, TypeScript), React 19, Remotion 4.0.552 (`remotion`, `@remotion/player`, `@remotion/renderer`, `@remotion/bundler`), Vitest, `@fontsource/unbounded` + `@fontsource/space-grotesk` + `@fontsource/jetbrains-mono`, tsx for scripts.

**Spec:** `docs/superpowers/specs/2026-12-30-github-unwrapped-design.md`

## Global Constraints
- No sign-in of any kind; the username is the only input.
- Formats exactly: story 1080x1920, square 1080x1080, portrait 1080x1350, landscape 1920x1080.
- 30 fps, total duration 900 frames (30 s).
- Server reads the token from `GITHUB_TOKEN`; it is never sent to the browser.
- Rendering must work offline apart from GitHub data: fonts come from npm, and the avatar falls back to initials if it fails to load.
- Chromium: pass `browserExecutable` from `REMOTION_CHROME` env when set (in this container `/opt/pw-browsers/chromium_headless_shell-1243/chrome-linux/headless_shell` or equivalent found at Task 7).
- Sample data is labelled "Sample data" visibly in the video and UI whenever it is used.
- Default year 2026; years 2008 to the current year are accepted.
- Stats cache 1 hour; MP4 cache on disk under `.cache/renders/`; one render at a time.

## Review Focus
1. A username typed with whitespace, a leading `@`, mixed case or as a full `https://github.com/<name>` URL resolves to the same user. (Test in Task 3: `normalizeUsername`.)
2. A user with zero contributions gets a "quiet year" video with no NaN, Infinity or empty scenes. (Tests in Task 2 and Task 6.)
3. Very long display names and repo names never overflow in story or square format; text is truncated with an ellipsis. (Test in Task 4: `fitText`.)
4. Fewer than 5 languages or repos, or none at all, still give valid scenes. (Tests in Task 5 and Task 6.)
5. Leap years (366 days), the current partly finished year and out-of-range years: leap years and the partial year work, and future or pre-2008 years are rejected with a clear message. (Tests in Task 2: `buildYearDays`; Task 8: route validation.)

---

### Task 1: Scaffold and format config

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `vitest.config.ts`, `.gitignore`, `src/lib/formats.ts`
- Test: `src/lib/formats.test.ts`

**Interfaces:**
- Produces: `type FormatId = 'story' | 'square' | 'portrait' | 'landscape'`; `FORMATS: Record<FormatId, {id, label, width, height, platforms: string[]}>`; `FPS = 30`; `DURATION_IN_FRAMES = 900`; `isFormatId(x: string): x is FormatId`.

- [ ] **Step 1:** `npm init`; install the stack listed above at those versions plus `typescript`, `@types/react`, `@types/node`, `tsx`. Scripts: `dev`, `build`, `start`, `test` (`vitest run`), `studio` (`remotion studio src/video/index.ts`), `render` (`tsx scripts/render.ts`). `.gitignore` includes `node_modules`, `.next`, `.cache`, `out`.
- [ ] **Step 2: Failing test** `formats.test.ts`: `FORMATS.story` is 1080x1920 and the same for the other three as in Global Constraints; every width and height is even (needed by H.264); `isFormatId('story')` is true and `isFormatId('tiktok')` is false; `DURATION_IN_FRAMES / FPS === 30`.
- [ ] **Step 3:** Run `npx vitest run src/lib/formats.test.ts`. Expected: FAIL (module missing).
- [ ] **Step 4:** Implement `src/lib/formats.ts`. Platforms:
  - story: Instagram Story, WhatsApp Status
  - square: LinkedIn, Instagram feed
  - portrait: LinkedIn feed, Instagram feed
  - landscape: X / Twitter
- [ ] **Step 5:** Run again. Expected: PASS. Commit "Scaffold project and video formats".

### Task 2: Stats model and derived stats

**Files:**
- Create: `src/lib/stats/types.ts`, `src/lib/stats/derive.ts`
- Test: `src/lib/stats/derive.test.ts`

**Interfaces:**
- Produces:
  - `DayCount = {date: string /*YYYY-MM-DD*/, count: number}`
  - `UnwrappedStats = {login, name, avatarUrl, year, isSample: boolean, totals: {contributions, commits, pullRequests, issues, reviews, privateContributions}, days: DayCount[], languages: {name, color, share /*0..1*/}[], repos: {nameWithOwner, contributions, stars, language: string|null, color: string|null}[], followers, derived: Derived}`
  - `Derived = {activeDays, longestStreak: {length, start: string|null, end: string|null}, bestDay: DayCount|null, bestMonth: {month: number /*0-11*/, count}|null, weekday: number[] /*7, Sun..Sat*/, weekendShare: number, monthly: number[] /*12*/, persona: Persona}`
  - `Persona = {id: 'streak-machine'|'weekend-warrior'|'polyglot'|'pr-machine'|'steady-orbit'|'quiet-year', title, tagline}`
  - `buildYearDays(year: number, days: DayCount[]): DayCount[]` (exactly every date of the year, missing dates set to 0)
  - `deriveStats(input: Omit<UnwrappedStats,'derived'>): Derived`
  - `pickPersona(...)` rules, in this order:
    1. total = 0 → quiet-year
    2. longest streak ≥ 30 → streak-machine
    3. weekend share ≥ 0.35 → weekend-warrior
    4. ≥ 5 languages each with share ≥ 0.05 → polyglot
    5. PRs ≥ 0.25 × contributions → pr-machine
    6. otherwise → steady-orbit

- [ ] **Step 1: Failing tests**:
  - `buildYearDays(2024, [])` has length 366 and `buildYearDays(2026, [])` has 365.
  - Streak across a month boundary (Jan 30 to Feb 2, all > 0) has length 4 with start `2026-01-30`.
  - `bestDay` is the highest count, with the earliest date winning a tie.
  - `bestMonth` and `monthly` sums equal total contributions.
  - `weekendShare` is 2/7 for a uniform year.
  - All-zero input gives `persona.id === 'quiet-year'`, `bestDay === null`, `weekendShare === 0` and no NaN anywhere (check with `JSON.stringify` not containing `null` for numeric fields and `Number.isFinite`).
  - Each persona rule gets one fixture.
- [ ] **Step 2:** Run `npx vitest run src/lib/stats`. Expected: FAIL.
- [ ] **Step 3:** Implement. Compute weekday with `new Date(date + 'T00:00:00Z').getUTCDay()` so the time zone cannot shift days.
- [ ] **Step 4:** Run. Expected: PASS. Commit "Add stats model and derived stats".

### Task 3: GitHub data and sample dataset

**Files:**
- Create: `src/lib/github/query.ts`, `src/lib/github/normalize.ts`, `src/lib/github/fetch.ts`, `src/lib/sample.ts`, `src/lib/github/__fixtures__/user.json`
- Test: `src/lib/github/normalize.test.ts`, `src/lib/github/fetch.test.ts`, `src/lib/sample.test.ts`

**Interfaces:**
- Consumes: `UnwrappedStats`, `deriveStats`, `buildYearDays` (Task 2).
- Produces:
  - `normalizeUsername(raw: string): string | null` (trims; strips a leading `@` and a `github.com/` URL prefix; validates `^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$`i; returns the name in its original case; null if invalid)
  - `USER_QUERY` (GraphQL with `$login, $from, $to`)
  - `normalizeGraphQL(data, year): UnwrappedStats`
  - `fetchUnwrapped(login: string, year: number, opts?: {token?: string, fetchImpl?: typeof fetch}): Promise<UnwrappedStats>`
  - Error classes `UserNotFoundError`, `RateLimitError`, `MissingTokenError`
  - `sampleStats(year: number, login = 'octo-sample'): UnwrappedStats` (deterministic, `isSample: true`)
  - `getStats(login, year)`: GitHub when `GITHUB_TOKEN` is set, else throws `MissingTokenError`; callers may choose `sampleStats` explicitly with `?sample=1` / `--sample`
- Query fields:
  - `user.name`, `login`, `avatarUrl(size: 400)`, `followers.totalCount`
  - `contributionsCollection(from,to)`: `totalCommitContributions`, `totalPullRequestContributions`, `totalIssueContributions`, `totalPullRequestReviewContributions`, `restrictedContributionsCount`, `contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}`, `commitContributionsByRepository(maxRepositories:10){contributions{totalCount} repository{nameWithOwner stargazerCount primaryLanguage{name color}}}`
  - `repositories(first:100, ownerAffiliations:OWNER, isFork:false, orderBy:{field:PUSHED_AT,direction:DESC}){nodes{languages(first:10,orderBy:{field:SIZE,direction:DESC}){edges{size node{name color}}}}}`
- Languages: sum sizes, top 5 by size, shares over the total of all languages, colour fallback `#8b949e`. Repos: top 5 by contributions. `totals.contributions` = calendar `totalContributions`.

- [ ] **Step 1: Failing tests**:
  - `normalizeUsername` cases: `'  @Octocat '`, `'https://github.com/octocat/'`, `'github.com/octocat'` → `'Octocat'`/`'octocat'`; `'bad name'`, `''`, `'-x'` → null.
  - `normalizeGraphQL(fixture, 2026)` gives 365 days, language shares summing to ≤ 1 with 5 or fewer entries, and repos sorted by contributions.
  - `fetchUnwrapped` with a fake fetch:
    - GraphQL `errors[0].type === 'NOT_FOUND'` → `UserNotFoundError`
    - HTTP 403 with `x-ratelimit-remaining: 0` → `RateLimitError`
    - The `Authorization: bearer <token>` header is sent.
  - `sampleStats(2026)` is deterministic (two calls deep-equal), has `isSample === true` and a total > 0.
- [ ] **Step 2:** Run `npx vitest run src/lib`. Expected: FAIL.
- [ ] **Step 3:** Implement. Sample data uses a seeded PRNG: weekday-heavy activity, a 34-day streak in spring, a few languages and repos with realistic names.
- [ ] **Step 4:** Run. Expected: PASS. Commit "Add GitHub fetcher, normalizer and sample data".

### Task 4: Video foundation (layout, background, root)

**Files:**
- Create: `src/video/index.ts`, `src/video/Root.tsx`, `src/video/Unwrapped.tsx`, `src/video/layout.ts`, `src/video/random.ts`, `src/video/fonts.ts`, `src/video/theme.ts`, `src/video/components/Starfield.tsx`, `src/video/components/SampleBadge.tsx`
- Test: `src/video/layout.test.ts`, `src/video/random.test.ts`

**Interfaces:**
- Consumes: `FORMATS`, `FPS`, `DURATION_IN_FRAMES`, `UnwrappedStats`, `sampleStats`.
- Produces:
  - `UnwrappedProps = {stats: UnwrappedStats, format: FormatId}`
  - `<Unwrapped {...UnwrappedProps}/>`
  - Root registers one `<Composition id={'unwrapped-'+format}>` per format with `defaultProps` from `sampleStats(2026)`
  - `getLayout(format): {width, height, safe: {top,right,bottom,left}, scale: number, orientation: 'portrait'|'square'|'landscape'}` (scale = min(width,height)/1080; safe margins at least 6% of each side, story top and bottom 12% for platform UI)
  - `fitText(text: string, maxChars: number): string` (ellipsis)
  - `seeded(seed: string): () => number` (mulberry32 of the string hash)
  - `theme` (palette: deep space `#05060f`, nebula violet, cyan, amber; font families)

- [ ] **Step 1: Failing tests**:
  - `getLayout('story').safe.top >= 1920*0.12`, and landscape `orientation === 'landscape'` with scale 1.
  - `fitText('a'.repeat(50), 20)` has length 20 and ends with `…`; short text is unchanged.
  - `seeded('octocat')` gives the same first 3 numbers on each call, different from `seeded('torvalds')`, all in [0,1).
- [ ] **Step 2:** Run `npx vitest run src/video`. Expected: FAIL.
- [ ] **Step 3:** Implement.
  - `Starfield`: 3 parallax layers of seeded stars with twinkle via `interpolate` on frame, drawn as absolutely positioned divs or a single SVG.
  - `Unwrapped`: a `<Series>` of scene placeholders, the starfield behind and `SampleBadge` when `stats.isSample`.
  - Fonts: import `@fontsource/*` CSS in `fonts.ts`.
  - Use the frontend-design skill's guidance for the visual direction.
- [ ] **Step 4:** Run the tests, expected PASS. Then run `npx remotion still src/video/index.ts unwrapped-story out/check.png --frame=30` with `--browser-executable` and check the PNG visually. Commit "Add video foundation".

### Task 5: Scenes 1–3: Warp, Commit Galaxy, Language Solar System

**Files:**
- Create: `src/video/scenes/Warp.tsx`, `src/video/scenes/Galaxy.tsx`, `src/video/scenes/SolarSystem.tsx`, `src/video/geometry.ts`
- Test: `src/video/geometry.test.ts`

**Interfaces:**
- Consumes: `UnwrappedProps`, `getLayout`, `seeded`, `theme`.
- Produces:
  - `galaxyPoints(days: DayCount[], radius: number, seed: string): {x, y, size, brightness, month}[]` (two-arm log spiral with month along the arm; `size` and `brightness` scale with count/max and are finite when max is 0)
  - `planetOrbits(languages, maxRadius): {name, color, share, orbitRadius, planetRadius, period}[]` (planet radius √share-scaled, between 0.04 and 0.14 of maxRadius; orbits evenly spaced)
  - Scene components take `UnwrappedProps`

- [ ] **Step 1: Failing tests**:
  - `galaxyPoints(buildYearDays(2026, []), 400, 's')` gives 365 points, all finite and within radius × 1.1.
  - The point with the largest count has the largest size.
  - `planetOrbits([], 400)` is `[]`.
  - With 5 languages, orbits strictly increase and every planet radius is in range.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement geometry, then the scenes:
  - **Warp:** stars stretch radially with frame, then a flash, then the name (via `fitText`) and avatar `<Img>` with an `onError` fallback to initials.
  - **Galaxy:** points appear month by month, the galaxy slowly rotates, and a total counter animates with `interpolate`.
  - **SolarSystem:** a glowing core with planets orbiting and labels showing name and percentage. With no languages, show "No public languages yet" around the core.
- [ ] **Step 4:** Run the tests (PASS) and render stills of frames 60, 200 and 360 for story and landscape. Inspect them. Commit "Add warp, galaxy and solar system scenes".

### Task 6: Scenes 4–6 and timeline

**Files:**
- Create: `src/video/scenes/Constellation.tsx`, `src/video/scenes/CometSupernova.tsx`, `src/video/scenes/Finale.tsx`, `src/video/timeline.ts`
- Modify: `src/video/Unwrapped.tsx`
- Test: `src/video/timeline.test.ts`

**Interfaces:**
- Produces: `TIMELINE: {id: 'warp'|'galaxy'|'solar'|'constellation'|'comet'|'finale', frames: number}[]` with frames 120, 210, 150, 150, 150, 120 (total 900); `sceneStart(id): number`.
- Scene content:
  - **Constellation:** up to 5 repo stars from the seed, joined by lines drawn progressively, with labels `fitText(name, 24)`, `N commits` and `★ stars`. With 0 repos, show the follower count as a lone star.
  - **CometSupernova:** a comet crosses with "N-day streak" and its dates, then a supernova with "Best day: N on Mon DD". In a quiet year, show a calm nebula with "A quiet orbit — next year is yours".
  - **Finale:** persona title and tagline, a stats grid (contributions, PRs, active days, longest streak, private contributions when > 0), and the site URL from `process.env.SITE_URL` passed as a prop, defaulting to `github-unwrapped`.

- [ ] **Step 1: Failing tests**:
  - TIMELINE frames sum to `DURATION_IN_FRAMES`.
  - `sceneStart('finale') === 780`.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement the timeline and scenes, and wire them into `<Series>` with ~10-frame cross-fades.
- [ ] **Step 4:** Run the tests (PASS). Render stills at the middle of each of the last 3 scenes for all four formats, using both the sample data and an all-zero (quiet year) variant. Inspect for overflow. Commit "Add constellation, comet and finale scenes".

### Task 7: Render service and CLI

**Files:**
- Create: `src/server/render.ts`, `src/server/queue.ts`, `src/server/browser.ts`, `scripts/render.ts`
- Test: `src/server/queue.test.ts`, `src/server/render.test.ts`

**Interfaces:**
- Consumes: `UnwrappedStats`, `FormatId`, `getStats`, `sampleStats`.
- Produces:
  - `renderKey(login, year, format, isSample): string` (lowercase login, `--sample` suffix)
  - `renderVideo({stats, format, onProgress}): Promise<string /*abs mp4 path*/>` (bundles once per process via a memoized `bundle()`, `selectComposition`, `renderMedia` with codec h264, crf 20, `pixelFormat: 'yuv420p'`, and skips rendering when the cached file exists)
  - `createQueue(concurrency=1)` with `enqueue(key, job): {id}`, `status(id): {state:'queued'|'rendering'|'done'|'error', progress:number, file?:string, error?:string}`; the same key while queued or running returns the same id
  - `chromeExecutable(): string | undefined` (`REMOTION_CHROME` env, else undefined)
  - CLI: `npm run render -- --user <name> [--year 2026] [--format all|story|...] [--sample] [--out out/]`

- [ ] **Step 1: Failing tests**:
  - `renderKey('Octo', 2026, 'story', false) === 'octo-2026-story'`.
  - Queue: two jobs with the same key give the same id; with concurrency 1 the second distinct job stays `queued` until the first resolves; a rejecting job ends as `error` with its message.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement. Find the container's headless shell path for `REMOTION_CHROME`.
- [ ] **Step 4:** Run the tests (PASS). Then run `npm run render -- --sample --user octo-sample --format all` and check with `ffprobe` that the four files in `out/` have dimensions 1080x1920, 1080x1080, 1080x1350, 1920x1080, a duration of 30.0 s and h264. Commit "Add render service and CLI".

### Task 8: API routes

**Files:**
- Create: `src/app/api/stats/[username]/route.ts`, `src/app/api/render/route.ts`, `src/app/api/render/[id]/route.ts`, `src/app/api/video/[file]/route.ts`, `src/server/statsCache.ts`, `src/lib/params.ts`
- Test: `src/lib/params.test.ts`, `src/server/statsCache.test.ts`

**Interfaces:**
- Produces:
  - `parseYear(raw: string|null, now = new Date()): number | {error}` (default 2026 capped at current year; 2008 ≤ year ≤ current year)
  - `getCachedStats(login, year, {sample}): Promise<UnwrappedStats>` (1 h in-memory TTL)
  - Routes return JSON `{error, code}` with codes: 400 invalid username/year, 404 user not found, 429 rate limited, 503 missing token (UI then offers sample)
  - `/api/video/[file]` only serves `^[a-z0-9-]+\.mp4$` from `.cache/renders`, with `Content-Disposition: attachment; filename="github-unwrapped-<login>-<year>-<format>.mp4"`

- [ ] **Step 1: Failing tests**:
  - `parseYear(null)` is 2026 when now is 2026-12-30.
  - `parseYear('2030')` and `parseYear('2005')` return `{error}`; `parseYear('2024')` is 2024.
  - The stats cache calls the fetcher once for two calls within the TTL and again after the TTL (fake timers).
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement the routes with `export const runtime = 'nodejs'`. Add `serverExternalPackages: ['@remotion/renderer','@remotion/bundler']` in `next.config.ts`.
- [ ] **Step 4:** Run the tests (PASS), then `npm run build`. Expected: the build succeeds. Commit "Add stats and render API routes".

### Task 9: Web UI

**Files:**
- Create: `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx`, `src/app/u/[username]/page.tsx`, `src/components/UsernameForm.tsx`, `src/components/PreviewStudio.tsx`, `src/components/ShareButtons.tsx`, `src/components/CosmicBackground.tsx`, `src/lib/share.ts`
- Test: `src/lib/share.test.ts`

**Interfaces:**
- Consumes: the API routes, `FORMATS`, `Unwrapped`, `TIMELINE`.
- Produces:
  - `buildCaption(stats): string`: "My 2026 in code: N contributions, a D-day streak and mostly <Lang>. Made with GitHub Unwrapped 🚀 #GitHubUnwrapped #developers"
  - `linkedInShareUrl(text: string, url: string): string` (`https://www.linkedin.com/feed/?shareActive=true&text=` + encoded text with the url appended)
  - `xShareUrl(text, url)` (`https://x.com/intent/post?text=&url=`)
  - `whatsappShareUrl(text, url)` (`https://wa.me/?text=`)
- Page behaviour:
  - **Landing:** a cosmic background (CSS/canvas), the headline, `UsernameForm` (validates with `normalizeUsername`, year select), and a collapsible note: "Want private work counted? GitHub → Settings → Public profile → Contributions & activity → turn on 'Include private contributions on my profile'."
  - **Preview page:** a server component that fetches stats (errors render a friendly card; a missing token offers a "Try with sample data" link `?sample=1`).
  - **PreviewStudio** (client):
    - `<Player component={Unwrapped}>` with format tabs that set `compositionWidth/Height`
    - A per-format Download button: POST to render, poll every 1 s, show progress, then trigger the download
    - Download all, which renders the formats sequentially
  - **ShareButtons:**
    - Uses `navigator.share({files:[mp4]})` when `navigator.canShare` allows it.
    - Otherwise it shows LinkedIn (downloads the portrait MP4, then opens `linkedInShareUrl`), X and WhatsApp links and Copy caption.
    - A stats summary panel sits beside the player.
  - `generateMetadata` gives the title "<name>'s 2026 in code" and an OG description; `src/app/u/[username]/opengraph-image.tsx` (next/og `ImageResponse`, 1200x630) draws the name, the total and a starfield for link previews.

- [ ] **Step 1: Failing tests**:
  - `buildCaption` with sample stats includes the total and top language.
  - `linkedInShareUrl('a b', 'https://x.y')` starts with `https://www.linkedin.com/feed/?shareActive=true&text=` and contains `a%20b`.
  - With zero languages, the caption omits the "mostly" clause.
- [ ] **Step 2:** Run. Expected: FAIL.
- [ ] **Step 3:** Implement, using the frontend-design skill for the visual direction (the same palette and fonts as the video).
- [ ] **Step 4:** Run the tests (PASS). Then run `npm run build && npm start` and use Playwright to:
  - Open `/`, submit `octo-sample` with sample data, and see the player.
  - Switch tabs and check the player aspect ratio changes.
  - Click Download for square and wait for the MP4 response.
  - Take screenshots at desktop and phone size.

  Commit "Add web UI".

### Task 10: Packaging and docs

**Files:**
- Create: `Dockerfile`, `.dockerignore`, `README.md`, `.env.example`

- [ ] **Step 1:** Dockerfile:
  - Node 22 bookworm-slim; install Chromium deps listed by Remotion (`libnss3 libdbus-1-3 libatk1.0-0 libgbm-dev libasound2 libxrandr2 libxkbcommon-dev libxfixes3 libxcomposite1 libxdamage1 libatk-bridge2.0-0 libpango-1.0-0 libcairo2 libcups2`).
  - Run `npx remotion browser ensure`, `npm ci`, `npm run build`, then `CMD npm start`. Expose 3000.
  - `.env.example`: `GITHUB_TOKEN=`, `SITE_URL=`, `REMOTION_CHROME=`.
- [ ] **Step 2:** README covers:
  - What it is and a demo GIF or still from `out/`.
  - Quick start: set the token, `npm run dev`.
  - CLI usage.
  - Formats table.
  - The private-contributions setting.
  - Deploy with Docker.
  - The Remotion licence note.
- [ ] **Step 3:** Run `npm test` and `npm run build`. Expected: all pass. Commit "Add Dockerfile and README".
