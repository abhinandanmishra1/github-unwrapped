import { describe, expect, it } from 'vitest';
import { sampleRival, sampleStats } from './sample';
import { shinobiProfile } from './shinobi/profile';
import { battlePath, buildBattleCaption, buildCaption, linkedInShareUrl, profilePath, whatsappShareUrl, xShareUrl } from './share';

const stats = { ...sampleStats(2026, 'octo'), isSample: false };
const count = stats.totals.contributions.toLocaleString('en-US');

describe('buildCaption', () => {
  it('claims the rank and names the main language', () => {
    const { rankTitle } = shinobiProfile(stats);
    const caption = buildCaption(stats);
    expect(caption).toContain(rankTitle);
    expect(caption).toContain('mostly in TypeScript');
    expect(caption).toContain(count);
    expect(caption).toContain('The character I code like: Rock Lee.');
  });

  it('uses the singular', () => {
    expect(buildCaption({ ...stats, totals: { ...stats.totals, contributions: 1 } })).toContain('1 contribution and');
  });

  it('is kind about a quiet year', () => {
    const quiet = { ...stats, totals: { ...stats.totals, contributions: 0 } };
    expect(buildCaption(quiet)).toContain('quiet');
    expect(buildCaption(quiet)).not.toMatch(/\b0\b/);
  });

  it('never passes sample numbers off as somebody\'s year', () => {
    const caption = buildCaption({ ...stats, isSample: true });
    expect(caption).not.toContain('My code');
    expect(caption).not.toContain(count);
  });
});

describe('buildBattleCaption', () => {
  const rival = { ...sampleRival(2026, 'ada'), isSample: false };

  it('says who won and by how much, the larger number first', () => {
    const caption = buildBattleCaption(stats, rival);
    expect(caption).toMatch(/^@octo fought @ada over every commit of 2026: @(octo|ada) won (\d+) days to (\d+), /);
    const [, , more, fewer] = /@(octo|ada) won (\d+) days to (\d+)/.exec(caption)!;
    expect(Number(more)).toBeGreaterThan(Number(fewer));
  });

  it('has no winner between equals', () => {
    expect(buildBattleCaption(stats, { ...stats, login: 'twin' })).toContain('nothing could part them');
  });

  it('never passes sample numbers off as a real fight', () => {
    expect(buildBattleCaption(stats, sampleRival(2026, 'ada'))).not.toContain('@ada');
  });
});

describe('battlePath', () => {
  it('leaves the defaults out', () => {
    expect(battlePath({ a: 'octo', b: 'ada' }, { year: 2026 })).toBe('/vs/octo/ada');
    expect(battlePath({ a: 'octo', b: 'ada' }, { year: 2024, fighters: { a: 'volt', b: 'dusk' }, sample: true })).toBe('/vs/octo/ada?year=2024&fa=volt&fb=dusk&sample=1');
  });
});

describe('share links', () => {
  const url = 'https://x.y/u/octo?year=2025&sample=1';

  it('escapes the text and the URL', () => {
    const linkedIn = linkedInShareUrl('a b', url);
    expect(linkedIn.startsWith('https://www.linkedin.com/feed/?shareActive=true&text=')).toBe(true);
    expect(linkedIn).toContain('a%20b');
    expect(new URL(linkedIn).searchParams.get('text')).toBe(`a b ${url}`);
    expect(new URL(whatsappShareUrl('a & b', url)).searchParams.get('text')).toBe(`a & b ${url}`);
    const post = new URL(xShareUrl('#a', url));
    expect(post.origin + post.pathname).toBe('https://x.com/intent/post');
    expect(post.searchParams.get('text')).toBe('#a');
    expect(post.searchParams.get('url')).toBe(url);
  });
});

describe('profilePath', () => {
  it('leaves the defaults out', () => {
    expect(profilePath('octo', { year: 2026 })).toBe('/u/octo');
    expect(profilePath('octo', { year: 2024, sample: true })).toBe('/u/octo?year=2024&sample=1');
  });
});
