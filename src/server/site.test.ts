import { afterEach, describe, expect, it, vi } from 'vitest';
import { metadataBase, siteUrl } from './site';

afterEach(() => vi.unstubAllEnvs());

describe('siteUrl', () => {
  it.each([
    ['', undefined],
    ['https://unwrapped.example/', 'https://unwrapped.example'],
    ['unwrapped.example', 'https://unwrapped.example'],
    ['http://localhost:3000', 'http://localhost:3000'],
    ['not a url', undefined],
  ])('reads %j as %j', (value, expected) => {
    vi.stubEnv('SITE_URL', value);
    expect(siteUrl()).toBe(expected);
  });
});

describe('metadataBase', () => {
  it('prefers SITE_URL, then the address asked for', () => {
    vi.stubEnv('SITE_URL', '');
    expect(metadataBase(new Headers({ host: 'localhost:3000' }))?.href).toBe('http://localhost:3000/');
    expect(metadataBase(new Headers({ host: 'inner', 'x-forwarded-host': 'a.example', 'x-forwarded-proto': 'https' }))?.href).toBe('https://a.example/');
    expect(metadataBase(new Headers())).toBeUndefined();
    vi.stubEnv('SITE_URL', 'https://b.example');
    expect(metadataBase(new Headers({ host: 'localhost:3000' }))?.href).toBe('https://b.example/');
  });
});
