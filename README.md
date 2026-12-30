# GitHub Unwrapped

Your year on GitHub as a half-minute ninja film. Type a username, get a video and a rank. No sign-in.

**[Try it: unwrapped.abhinandanmishra.in](https://unwrapped.abhinandanmishra.in)**

![The landing page: a village at night](docs/media/landing.jpg)

## What you get

**A film of one year.** A lantern for every day, your top languages, your repos as missions, your biggest day as a finishing move, and a rank at the end.

![Five moments of a year](docs/media/year.jpg)

**A battle between two people.** Twelve months, twelve rounds. Whoever made more contributions on more days wins the month.

![Five moments of a battle](docs/media/battle.jpg)

**Music from your own commits.** Each film has its own track, made in code, that follows what happens on screen.

**Four sizes to share.** Story, square, portrait and landscape, as MP4.

## Run it on your computer

You need [Node](https://nodejs.org) 22.12 or newer.

```sh
git clone https://github.com/abhinandanmishra1/github-unwrapped
cd github-unwrapped
npm install
npm start
```

Then open <http://localhost:8787/u/octocat?sample=1>. `?sample=1` uses made-up data, so you need no token to look around.

For real usernames, create a [classic GitHub token](https://github.com/settings/tokens) with no scopes ticked, and put it in a file called `.env.local`:

```sh
GITHUB_TOKEN=your_token
```

## How it works

1. A small Cloudflare Worker asks GitHub for the year and keeps the answer for an hour.
2. The page turns those numbers into a film with [Remotion](https://www.remotion.dev), and composes the music.
3. Your own browser makes the MP4. The video is never uploaded, and no server has to render it.

Built with Next.js, React, TypeScript, Remotion and Cloudflare Workers.

| Folder | What is in it |
|---|---|
| `src/lib` | Stats, ranks and battle rules |
| `src/video` | The films, as React components |
| `src/music` | The synthesizer and the score |
| `src/app`, `src/components` | The website |
| `worker` | The GitHub lookup |
| `scripts` | Command line tools |

## Contribute

Ideas, bug reports and pull requests are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) gets you started in a few minutes.

## More details

<details>
<summary>How ranks are worked out</summary>

Your power is your contributions, plus:

- 2 for each active day
- 5 for each day of your longest streak
- 3 for each pull request and each review
- 20 for each language
- half a point for each star on your own repos, up to 1,000 stars

| Rank | Power |
|---|---|
| Academy Student | 0 |
| Genin | 50 |
| Chunin | 400 |
| Jonin | 1,200 |
| Anbu | 2,500 |
| Hokage (or another Kage, by your main language) | 4,500 |
| Sage of Six Repos | 8,000 |

Repos are graded by commits: S from 200, A from 100, B from 50, C from 20, and D below that.

</details>

<details>
<summary>Private contributions</summary>

They count only if you show them on your profile: on GitHub, open Settings, then Public profile, and turn on "Include private contributions on my profile". Only the number is used. Private repos are never named.

</details>

<details>
<summary>Make videos from the command line</summary>

```sh
npm run render -- --sample --format story
npm run render -- --user octocat --vs hubot --fighters ember,tide
```

Videos land in `out/`. For real usernames, set `GITHUB_TOKEN` in your shell first.

| Option | Meaning |
|---|---|
| `--user` | GitHub username |
| `--vs` | A second username, for a battle |
| `--fighters` | Two of `ember`, `gale`, `tide`, `volt`, `slate`, `cinder`, `wisp`, `dusk` |
| `--year` | 2008 to this year |
| `--format` | `story`, `square`, `portrait`, `landscape` or `all` |
| `--mute` | No music |
| `--sample` | Made-up data, no token needed |
| `--out` | Another folder for the videos |

</details>

<details>
<summary>Deploy your own copy</summary>

It runs on Cloudflare's free plan.

1. In [wrangler.jsonc](wrangler.jsonc), change the address under `routes` to a domain on your Cloudflare account, or delete the `routes` line to use a free `workers.dev` address.
2. Run:

```sh
npx wrangler login
npx wrangler secret put GITHUB_TOKEN
NEXT_PUBLIC_SITE_URL=https://your-address npm run deploy
```

`NEXT_PUBLIC_SITE_URL` is shown at the end of every video.

</details>

## License

The code is [MIT](LICENSE). Remotion has [its own license](https://www.remotion.dev/license): free for individuals and small companies, paid for larger ones. Its browser renderer tells its makers that a video was finished and on which site, but nothing about the person.

This is an unofficial fan-made theme, not affiliated with or endorsed by the Naruto rights holders or GitHub. All art and music is original; rank and character names appear as text only.
