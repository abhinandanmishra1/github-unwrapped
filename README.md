# GitHub Unwrapped

What rank has your code earned? Enter a GitHub username and its year becomes a half-minute ninja film, with music composed from that person's own commits. Then challenge somebody else and fight it out, month by month. There is no sign-in.

![The landing page: a mountain village at night](docs/media/landing.jpg)

## A year as a film

![Five moments of a year](docs/media/year.jpg)

- A lantern for every day, brighter when you did more.
- Every top language has a land of its own on the map, and your main one decides which technique your biggest day unleashes.
- Repos are missions, graded by commits.
- A rank at the end, from Academy Student to Kage and beyond.
- The page also tells you which Naruto character you code like, and which number gave you away.

![The five techniques: fire, wind, water, lightning and earth](docs/media/techniques.jpg)

## A battle between two years

![Five moments of a battle](docs/media/battle.jpg)

Two usernames, two ninjas out of eight, never the same one twice. Every month is a round. A day goes to whoever made more contributions, a month to whoever won more days, and level months to the larger total.

| Lead in a month | What happens |
|---|---|
| Next to nothing | Blades lock, and it is over by a blade's width |
| Clear | A clean hit |
| Twice the days, or more | The strongest weapon and its signature move |

The year is settled the same way, with both techniques let loose at once and a scoreboard to finish.

## The music

Every film has its own, synthesized from scratch at 180 beats a minute: flute, shamisen, koto, taiko, hand drum and wooden clappers. Each jump, stamp, clash and blow on screen is a hit in the score, so no two people hear the same track. Turn it off to add a song from Instagram's library instead.

## Run it

You need Node 22.12 or newer and a GitHub token. [Create a classic token](https://github.com/settings/tokens) with no scopes ticked: that is enough for public data. The token stays on the server.

```sh
npm install
cp .env.example .env.local   # then put your token in GITHUB_TOKEN
npm start                    # builds the site and runs it at http://localhost:8787
```

No token yet? Add `?sample=1` to any profile page, such as `http://localhost:8787/u/octocat?sample=1` or `http://localhost:8787/vs/octocat/hubot?sample=1`, to see it with made-up data. Sample videos always say so.

## Sizes

| Size | Pixels | Made for |
|---|---|---|
| Story | 1080 x 1920 | Instagram Story, WhatsApp Status |
| Square | 1080 x 1080 | LinkedIn, Instagram feed |
| Portrait | 1080 x 1350 | LinkedIn feed, Instagram feed |
| Landscape | 1920 x 1080 | X |

Videos are made in the visitor's own browser, picture and sound, so nothing is uploaded and no server has to render. The size on show starts by itself in the background, steps aside while the preview plays, and is kept in the browser once it is done, so a refresh loses nothing. It works in current versions of Chrome, Edge, Safari and Firefox. How long it takes depends on the device: with a graphics card it is much faster than without one.

## From the command line

```sh
npm run render -- --user octocat
npm run render -- --user octocat --vs hubot --fighters ember,tide
```

The videos land in `out/`. The command does not read `.env.local`, so set `GITHUB_TOKEN` in your shell first.

| Option | Meaning |
|---|---|
| `--user` | GitHub username or profile link |
| `--vs` | A second username, for a battle |
| `--fighters` | Two of `ember`, `gale`, `tide`, `volt`, `slate`, `cinder`, `wisp`, `dusk`; chosen by language when left out |
| `--year` | 2008 to this year; 2026 when left out |
| `--format` | `story`, `square`, `portrait`, `landscape` or `all` (the default) |
| `--mute` | Leave the music out |
| `--sample` | Use made-up data; needs no token |
| `--out` | Folder for the videos |

## Counting private work

Private contributions are counted only if you have turned them on: on GitHub, open Settings, then Public profile, and under "Contributions & activity" turn on "Include private contributions on my profile". Only their number is used. Private repos are never named.

Daily counts come from the calendar on the public profile page, because GitHub's API leaves out private work that your token cannot read, such as an organization's behind single sign-on. If that page cannot be read, the API's lower numbers are used and the Worker's log says so.

## Ranks

Your power score is your contributions, plus 2 for each active day, 5 for each day of your longest streak, 3 for each pull request and review, 20 for each language, and half a point for each star on your own repos (up to 1,000 stars).

| Rank | Power |
|---|---|
| Academy Student | 0 |
| Genin | 50 |
| Chunin | 400 |
| Jonin | 1,200 |
| Anbu | 2,500 |
| Kage (Hokage, Kazekage, Mizukage, Raikage or Tsuchikage) | 4,500 |
| Sage of Six Repos | 8,000 |

Repos are graded by commits: S from 200, A from 100, B from 50, C from 20, and D below that.

## Deploy

The site runs on Cloudflare's free plan. All pages are plain files, which are free to serve without limit. One small Worker looks people up on GitHub, keeps each answer for an hour, and puts the names into link previews. The free plan allows 100,000 of those requests a day, and stops there instead of charging.

```sh
npx wrangler login
npx wrangler secret put GITHUB_TOKEN   # paste the token when it asks
npm run deploy
```

The address is in [wrangler.jsonc](wrangler.jsonc) under `routes`; its domain has to be on the same Cloudflare account. For an address of your own, change it there and set `NEXT_PUBLIC_SITE_URL` while building, as it is shown at the end of every video.

## Work on it

```sh
npm test            # unit tests
npm run dev         # pages that reload as you edit, at http://localhost:3000; keep npm start running for lookups
npm run studio      # scrub through every video in Remotion Studio
npm run compose     # recompose the sample music after changing src/music
npx tsx scripts/site-art/render.ts     # repaint the website's village
npx tsx scripts/site-art/fighters.tsx  # redraw the fighters' portraits
```

| Folder | What is there |
|---|---|
| `src/lib` | Stats, ranks, battle rules and captions: plain functions |
| `src/video` | The videos, as React components |
| `src/music` | The synthesizer and the score |
| `src/app`, `src/components` | The website, and making videos in the browser |
| `worker` | The lookups and link previews on Cloudflare |
| `scripts` | The command line renderer, and the site's own pictures |

## Notices

- Unofficial fan-made theme. Not affiliated with or endorsed by the Naruto rights holders. All art and music is original; rank and character names appear as text only.
- Not made by or affiliated with GitHub.
- The videos are made with [Remotion](https://www.remotion.dev/), whose browser renderer counts each finished video with its makers and sends them the site's address, but nothing about the person. It is free for individuals and companies of up to three people. Larger companies need a [Remotion license](https://www.remotion.dev/license).
