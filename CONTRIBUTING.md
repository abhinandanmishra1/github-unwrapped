# Contributing

Thanks for helping. Small changes are as welcome as big ones.

## Get it running

You need [Node](https://nodejs.org) 22.12 or newer. You do not need a GitHub token or a Cloudflare account.

1. Fork this repo on GitHub, then:

```sh
git clone https://github.com/<your-username>/github-unwrapped
cd github-unwrapped
npm install
npm start
```

2. Open one of these. They use made-up data:
   - A year: <http://localhost:8787/u/octocat?sample=1>
   - A battle: <http://localhost:8787/vs/octocat/hubot?sample=1>

`npm start` builds the site once. Two commands are quicker while you work:

| Working on | Run | What it does |
|---|---|---|
| The films | `npm run studio` | Lets you scrub through every film, frame by frame |
| The website | `npm run dev` | Reloads as you type, at <http://localhost:3000> |

## Find something to do

- Look through the [open issues](https://github.com/abhinandanmishra1/github-unwrapped/issues).
- Fix a bug, a typo or something that looks wrong on your phone.
- Add a fighter, a scene or a technique.

For anything big, open an issue first, so that nobody builds the same thing twice.

## Where things are

| To change | Look in |
|---|---|
| A scene in the year film | `src/video/shinobi/scenes` |
| A scene in the battle | `src/video/battle/scenes` |
| The fighters | `src/lib/battle/fighters.ts` and `src/video/battle/components/Figure.tsx` |
| Ranks and grades | `src/lib/shinobi/rank.ts` |
| The music | `src/music` |
| The website | `src/app` and `src/components` |
| The GitHub lookup | `src/lib/github` and `worker` |

## Send a pull request

1. Make a branch: `git switch -c my-change`
2. Make your change.
3. Check it:

```sh
npm test
npx tsc --noEmit
```

4. Push the branch and open a pull request. Say what changed and why. If it changes how something looks, add a screenshot.

## Good to know

- **Only original art and music.** No characters, logos, songs or images from anime, games or brands.
- **Films must be the same every time.** Use `seeded()` from `src/video/random.ts` instead of `Math.random()`, and the frame number instead of the clock.
- **Check all four sizes** when you change a scene: story, square, portrait and landscape.
- **If you change the music or its timing**, run `npm run compose` and commit the files it updates. It needs [ffmpeg](https://ffmpeg.org). A test reminds you if you forget.
- **Never commit a token.** Keep it in `.env.local`, which git ignores.

By contributing, you agree that your work is shared under the [MIT license](LICENSE).
