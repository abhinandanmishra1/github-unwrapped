import { BattleForm } from '../components/BattleForm';
import { SavedVideos } from '../components/SavedVideos';
import { Showreel } from '../components/Showreel';
import { World } from '../components/World';
import { YearForm } from '../components/YearForm';
import { normalizeUsername } from '../lib/github/normalize';
import { DEFAULT_YEAR, parseYear, years } from '../lib/params';
import { REPO, REPO_URL } from '../lib/repo';
import { CHARACTERS } from '../lib/shinobi/character';
import { firstOf } from '../server/query';

const SCENES = [
  'A scroll opens on your name',
  'A year of training, one lantern a day',
  'Your languages, each in a land of its own',
  'Your repos, as completed missions',
  'Your biggest day, as a technique',
  'The rank you have earned',
];

const STAKES = [
  { picture: 'battle-level', title: 'Level', text: 'Their blades lock, and nobody gives way.' },
  { picture: 'battle-ahead', title: 'Ahead', text: 'A clean hit, and the other side’s strength drops.' },
  { picture: 'battle-far', title: 'Far ahead', text: 'Out comes the strongest weapon.' },
];

type Search = Promise<Record<string, string | string[] | undefined>>;

export default async function Page({ searchParams }: { searchParams: Search }) {
  const query = await searchParams;
  const year = parseYear(firstOf(query, 'year'));
  const defaultYear = typeof year === 'number' ? year : DEFAULT_YEAR;
  const names = { a: normalizeUsername(firstOf(query, 'a') ?? '') ?? undefined, b: normalizeUsername(firstOf(query, 'b') ?? '') ?? undefined };

  return (
    <World scenic>
      <main>
        <section className="hero">
          <picture>
            <source media="(max-aspect-ratio: 1/1)" srcSet="/site/village-tall.webp" />
            <img src="/site/village-wide.webp" alt="" width={2400} height={1350} fetchPriority="high" />
          </picture>
          <div className="page">
            <h1>What rank has your code earned?</h1>
            <p className="lead">Your year on GitHub becomes a 30-second ninja film, with a rank, your top languages and music made from your own days.</p>
            <YearForm years={years()} defaultYear={defaultYear} />
          </div>
        </section>

        <SavedVideos />

        <section className="film page">
          <Showreel name="year" label="A year as a film, on sample data" />
          <div>
            <h2>Thirty seconds, six scenes</h2>
            <p className="lead">No two are the same. The path, the languages, the technique and every drum hit come from one person’s commits.</p>
            <ol className="scenes">
              {SCENES.map((text, i) => (
                <li key={text}>
                  <img src={`/site/scenes/year-${i + 1}.webp`} alt="" width={360} height={640} loading="lazy" decoding="async" />
                  <p>{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="battle" id="battle">
          <div className="page">
            <h2>Now challenge somebody</h2>
            <p className="lead">Two usernames, two ninjas, twelve rounds. Each month goes to whoever made more contributions on more days.</p>
            <BattleForm years={years()} defaultYear={defaultYear} names={names} />
            <ul className="stakes">
              {STAKES.map(({ picture, title, text }) => (
                <li key={title}>
                  <img src={`/site/scenes/${picture}.webp`} alt="" width={360} height={640} loading="lazy" decoding="async" />
                  <div>
                    <h3>{title}</h3>
                    <p>{text}</p>
                  </div>
                </li>
              ))}
            </ul>
            <p className="hint">The pictures show sample data.</p>
          </div>
        </section>

        <section className="likeness page">
          <div>
            <h2>Which Naruto character do you code like?</h2>
            <p className="lead">There is no quiz. Your habits decide, and your page tells you which number gave you away.</p>
          </div>
          <ul>
            {CHARACTERS.map(({ name, habit }) => (
              <li key={name}>
                <strong>{name}</strong>
                <span>{habit}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="source page">
          <div>
            <h2>It is all open source</h2>
            <p className="lead">The scenes, the synthesizer and this page are all in one repository. Run it with your own token, or change anything you like.</p>
            <div className="row">
              <a className="button button-big" href={REPO_URL}>
                See the code on GitHub
              </a>
              <a className="button button-big button-quiet" href={`${REPO_URL}/issues`}>
                Report a problem
              </a>
            </div>
          </div>
          <figure>
            <figcaption>{REPO}</figcaption>
            <pre>
              <code>{`git clone ${REPO_URL}\ncd github-unwrapped && npm install\nnpm run render -- --user you --vs rival`}</code>
            </pre>
          </figure>
        </section>

        <details className="private page">
          <summary>Want private work counted too?</summary>
          <p>
            On GitHub, open Settings, then Public profile. Under Contributions &amp; activity, turn on “Include private contributions on my profile”. Only the number of contributions is ever shown,
            never a private repo’s name.
          </p>
        </details>
      </main>
    </World>
  );
}
