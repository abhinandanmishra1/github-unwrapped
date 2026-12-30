import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker, { previewOf, type Env } from './index';

const user = readFileSync(new URL('../src/lib/github/__fixtures__/user.json', import.meta.url), 'utf8');
const site = 'https://unwrapped.example';
const files = vi.fn(async () => new Response('file'));
const kept = new Map<string, Response>();

function ask(path: string, { method = 'GET', env = {} }: { method?: string; env?: Partial<Env> } = {}) {
  return worker.fetch(new Request(site + path, { method }), { ASSETS: { fetch: files }, GITHUB_TOKEN: 'secret-token', ...env }, { waitUntil: (work) => void work });
}

const github = vi.fn(async (url: string | URL | Request, _init?: RequestInit) => (String(url).startsWith('https://api.github.com/') ? new Response(user) : new Response('busy', { status: 429 })));

beforeEach(() => {
  kept.clear();
  github.mockClear();
  files.mockClear();
  vi.stubGlobal('fetch', github);
  vi.stubGlobal('caches', { default: { match: async (key: string) => kept.get(key)?.clone(), put: async (key: string, response: Response) => void kept.set(key, response) } });
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('GET /api/stats/<name>', () => {
  it('looks somebody up once, however the link was written', async () => {
    const first = await ask('/api/stats/Octo?year=2026');
    expect(first.status).toBe(200);
    expect(first.headers.get('Cache-Control')).toContain('s-maxage=3600');
    expect(await first.json()).toMatchObject({ year: 2026, isSample: false });
    const calls = github.mock.calls.length;
    expect((await ask('/api/stats/octo?sample=x&year=2026')).status).toBe(200);
    expect(github.mock.calls).toHaveLength(calls);
  });

  it('shows the token to the API and to nobody else', async () => {
    const response = await ask('/api/stats/octo');
    for (const [url, init] of github.mock.calls) expect(JSON.stringify(init?.headers).includes('secret-token'), String(url)).toBe(String(url).startsWith('https://api.github.com/'));
    expect(JSON.stringify([...response.headers]) + (await response.text())).not.toContain('secret-token');
  });

  it.each([
    ['/api/stats/a%20b', 400, 'invalid_username'],
    ['/api/stats/%', 400, 'invalid_username'],
    ['/api/stats/octo?year=1999', 400, 'invalid_year'],
  ])('refuses %s without asking GitHub', async (path, status, code) => {
    const response = await ask(path);
    expect(response.status).toBe(status);
    expect(await response.json()).toMatchObject({ code });
    expect(github).not.toHaveBeenCalled();
  });

  it('says so when there is no token, and keeps no failure', async () => {
    const response = await ask('/api/stats/octo', { env: { GITHUB_TOKEN: undefined } });
    expect(response.status).toBe(503);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(kept.size).toBe(0);
  });
});

describe('everything else', () => {
  it('is a file, and only read', async () => {
    expect(await (await ask('/anything')).text()).toBe('file');
    expect((await ask('/api/stats/octo', { method: 'POST' })).status).toBe(405);
  });
});

describe('previewOf', () => {
  const of = (path: string) => previewOf(new URL(path, site));

  it('names the person or the two rivals, and starts their lookups', () => {
    expect(of('/u/octo?year=2025')).toMatchObject({ title: 'octo’s 2025 in code', path: '/u/octo?year=2025', lookups: ['/api/stats/octo?year=2025'] });
    expect(of('/vs/octo/ada/?year=2025')).toMatchObject({ title: 'octo vs ada, 2025', lookups: ['/api/stats/octo?year=2025', '/api/stats/ada?year=2025'] });
  });

  it('says when it is sample data, and looks nobody up', () => {
    const preview = of('/u/octo?sample=1');
    expect(preview?.description).toContain('sample data');
    expect(preview?.lookups).toEqual([]);
  });

  it.each(['/u/', '/u/a%20b', '/u/%3Cscript%3E', '/u/octo/more', '/vs/octo', '/vs/octo/OCTO', '/u/octo?year=1999'])('has nothing to say about %s', (path) => {
    expect(of(path)).toBeNull();
  });
});
